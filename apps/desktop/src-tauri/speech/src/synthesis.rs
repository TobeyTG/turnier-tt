//! Runs Supertonic 3, after the example its makers publish: https://github.com/supertone-inc/supertonic
//! (MIT, see `LICENSE-supertonic.txt`, which the app ships).

use crate::{SpeechError, sources};
use rten::{Model, ModelOptions, ValueOrView};
use rten_tensor::{NdTensor, Tensor, prelude::*};
use serde::Deserialize;
use std::path::Path;
use unicode_normalization::UnicodeNormalization;

const SAMPLE_RATE: u32 = 44_100;
/// The model computes sound in blocks of this many samples and describes each by this many numbers.
const BLOCK_SAMPLES: usize = 3072;
const BLOCK_VALUES: usize = 144;
/// More sound better and take longer; the makers' default.
const STEPS: usize = 8;

#[derive(Deserialize)]
struct Style {
    style_ttl: StylePart,
    style_dp: StylePart,
}

#[derive(Deserialize)]
struct StylePart {
    data: Vec<Vec<Vec<f32>>>,
}

impl StylePart {
    fn tensor(self) -> NdTensor<f32, 3> {
        let [a, b] = [self.data.len(), self.data[0].len()];
        let values: Vec<f32> = self.data.into_iter().flatten().flatten().collect();
        NdTensor::from_data([a, b, values.len() / (a * b)], values)
    }
}

/// Reads German text out and returns a WAV file. `rate` 1 is the normal speed.
///
/// Loads the voice for each call: that takes a fraction of a second, and keeping it would take 400 MB of memory.
pub fn synthesize(dir: &Path, text: &str, rate: f32) -> Result<Vec<u8>, SpeechError> {
    let spoken = compute(dir, text, rate);
    // glibc would keep most of that memory for the next call.
    #[cfg(all(target_os = "linux", target_env = "gnu"))]
    // SAFETY: takes no pointer and may be called at any time.
    unsafe {
        libc::malloc_trim(0);
    }
    spoken
}

fn compute(dir: &Path, text: &str, rate: f32) -> Result<Vec<u8>, SpeechError> {
    let characters: Vec<i32> = read_json(&dir.join(sources::CHARACTERS.name))?;
    let style: Style = read_json(&dir.join(sources::STYLE.name))?;
    let (style, rhythm) = (style.style_ttl.tensor(), style.style_dp.tensor());

    let text = characters_of(text, &characters);
    let length = text.len();
    let text = NdTensor::from_data([1, length], text);
    let text_mask = NdTensor::<f32, 3>::full([1, 1, length], 1.0);

    let seconds = run(
        &load(dir, sources::DURATION.name)?,
        vec![
            ("text_ids", text.view().into()),
            ("style_dp", rhythm.view().into()),
            ("text_mask", text_mask.view().into()),
        ],
        "duration",
    )?
    .to_vec()[0]
        / rate.clamp(0.5, 2.0);
    let samples = (seconds * SAMPLE_RATE as f32) as usize;
    let blocks = samples.div_ceil(BLOCK_SAMPLES);

    let meaning = run(
        &load(dir, sources::TEXT.name)?,
        vec![
            ("text_ids", text.view().into()),
            ("style_ttl", style.view().into()),
            ("text_mask", text_mask.view().into()),
        ],
        "text_emb",
    )?;

    let estimator = load(dir, sources::ESTIMATOR.name)?;
    let sound_mask = NdTensor::<f32, 3>::full([1, 1, blocks], 1.0);
    let steps = NdTensor::from_data([1], vec![STEPS as f32]);
    let mut sound =
        NdTensor::from_data([1, BLOCK_VALUES, blocks], noise(BLOCK_VALUES * blocks)).into_dyn();
    for step in 0..STEPS {
        let step = NdTensor::from_data([1], vec![step as f32]);
        sound = run(
            &estimator,
            vec![
                ("noisy_latent", sound.view().into()),
                ("text_emb", meaning.view().into()),
                ("style_ttl", style.view().into()),
                ("latent_mask", sound_mask.view().into()),
                ("text_mask", text_mask.view().into()),
                ("current_step", step.view().into()),
                ("total_step", steps.view().into()),
            ],
            "denoised_latent",
        )?;
    }

    let mut wave = run(
        &load(dir, sources::VOCODER.name)?,
        vec![("latent", sound.view().into())],
        "wav_tts",
    )?
    .to_vec();
    wave.truncate(samples);
    Ok(wav(&wave))
}

/// As the model knows them: umlauts in two parts, and none it does not know.
fn characters_of(text: &str, known: &[i32]) -> Vec<i32> {
    let text = text.replace(['–', '—', '‑'], "-");
    let text = text.replace(['’', '‘', '´', '`'], "'");
    // Letters it lacks, by the closest one it has.
    let text = text.replace('ə', "e").replace('Ə', "E").replace('Ð', "D");
    let text = text.replace(['/', '_', '|', '#', '[', ']', '<', '>'], " ");
    let text = text.split_whitespace().collect::<Vec<_>>().join(" ");
    format!("<de>{text}.</de>")
        .nfkd()
        .filter_map(|character| known.get(character as usize).copied())
        .filter(|&id| id >= 0)
        .collect()
}

/// Normally distributed (Box-Muller), and always the same, so that a call sounds the same each time.
fn noise(length: usize) -> Vec<f32> {
    let mut random = fastrand::Rng::with_seed(1);
    let mut value = || {
        let radius = (-2.0 * (1.0 - random.f32()).ln()).sqrt();
        radius * (std::f32::consts::TAU * random.f32()).cos()
    };
    (0..length).map(|_| value()).collect()
}

fn read_json<T: serde::de::DeserializeOwned>(path: &Path) -> Result<T, SpeechError> {
    let file = std::fs::read(path).map_err(|_| SpeechError::Damaged)?;
    serde_json::from_slice(&file).map_err(|_| SpeechError::Damaged)
}

fn load(dir: &Path, name: &str) -> Result<Model, SpeechError> {
    ModelOptions::with_all_ops()
        .load_file(dir.join(name))
        .map_err(|_| SpeechError::Damaged)
}

fn run(
    model: &Model,
    inputs: Vec<(&str, ValueOrView)>,
    output: &str,
) -> Result<Tensor<f32>, SpeechError> {
    let inputs = inputs
        .into_iter()
        .map(|(name, value)| Ok((model.node_id(name)?, value)))
        .collect::<Result<_, rten::RunError>>()
        .map_err(failed)?;
    let output = model.node_id(output).map_err(failed)?;
    let [value] = model.run_n(inputs, [output], None).map_err(failed)?;
    value.into_tensor().ok_or_else(|| failed("kein Ton"))
}

fn failed(err: impl std::fmt::Display) -> SpeechError {
    SpeechError::Speak(err.to_string())
}

/// 16 bits, one channel.
fn wav(samples: &[f32]) -> Vec<u8> {
    let length = samples.len() as u32 * 2;
    let mut file = Vec::with_capacity(44 + length as usize);
    file.extend(b"RIFF");
    file.extend((36 + length).to_le_bytes());
    file.extend(b"WAVEfmt ");
    file.extend(16u32.to_le_bytes());
    file.extend([1u16, 1].map(u16::to_le_bytes).concat());
    file.extend(
        [SAMPLE_RATE, SAMPLE_RATE * 2]
            .map(u32::to_le_bytes)
            .concat(),
    );
    file.extend([2u16, 16].map(u16::to_le_bytes).concat());
    file.extend(b"data");
    file.extend(length.to_le_bytes());
    for sample in samples {
        file.extend(((sample.clamp(-1.0, 1.0) * f32::from(i16::MAX)) as i16).to_le_bytes());
    }
    file
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn leaves_out_characters_the_model_does_not_know() {
        // Knows ASCII and the two dots of an umlaut.
        let mut known: Vec<i32> = (0..0x309).map(|_| -1).collect();
        (0..128).for_each(|i| known[i] = i as i32);
        known[0x308] = 200;
        let read = |text| characters_of(text, &known);
        assert_eq!(read("Bäcker🏓"), read("Ba\u{308}cker"));
        assert!(read("Bäcker").contains(&200));
        assert_eq!(read("Müller–Lüdenscheidt"), read("Müller-Lüdenscheidt"));
        assert_eq!(read("O’Neill"), read("O'Neill"));
        assert_eq!(read("Məmmədov"), read("Memmedov"));
        assert_eq!(read("Herren/Damen"), read("Herren  Damen"));
    }

    #[test]
    fn writes_the_header_a_wav_file_needs() {
        let file = wav(&[0.0, 1.0, -2.0]);
        assert_eq!(file.len(), 44 + 6);
        assert_eq!(&file[24..28], &44_100u32.to_le_bytes());
        assert_eq!(&file[40..44], &6u32.to_le_bytes());
        assert_eq!(
            &file[46..],
            [32_767i16, -32_767].map(i16::to_le_bytes).concat()
        );
    }
}
