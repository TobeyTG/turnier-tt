//! What the voice consists of and where it comes from: Supertonic 3, whose licence (OpenRAIL-M) the user
//! accepts by downloading it. Nothing of it is part of Turnier-TT.

use crate::download::Download;

macro_rules! file {
    ($name:literal, $path:literal, $sha256:literal, $size:literal) => {
        Download {
            name: $name,
            url: concat!(
                "https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46/",
                $path
            ),
            sha256: $sha256,
            size: $size,
        }
    };
}

pub const CHARACTERS: Download = file!(
    "unicode_indexer.json",
    "onnx/unicode_indexer.json",
    "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f",
    277_676
);
/// The man's voice "M1".
pub const STYLE: Download = file!(
    "voice.json",
    "voice_styles/M1.json",
    "e35604687f5d23694b8e91593a93eec0e4eca6c0b02bb8ed69139ab2ea6b0a5b",
    291_748
);
pub const DURATION: Download = file!(
    "duration_predictor.onnx",
    "onnx/duration_predictor.onnx",
    "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db",
    3_700_147
);
pub const TEXT: Download = file!(
    "text_encoder.onnx",
    "onnx/text_encoder.onnx",
    "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff",
    36_416_150
);
pub const VOCODER: Download = file!(
    "vocoder.onnx",
    "onnx/vocoder.onnx",
    "085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba",
    101_424_195
);
pub const ESTIMATOR: Download = file!(
    "vector_estimator.onnx",
    "onnx/vector_estimator.onnx",
    "883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c",
    256_534_781
);

pub const FILES: [Download; 6] = [CHARACTERS, STYLE, DURATION, TEXT, VOCODER, ESTIMATOR];
