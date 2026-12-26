//! What the voice consists of and where it comes from. Nothing of it is part of Turnier-TT: Piper is
//! GPL-3.0 and only ever downloaded by the user and started as a program of its own.

use crate::download::Download;

/// Piper and its packages; pip checks their hashes.
pub const REQUIREMENTS: &str = include_str!("../requirements.txt");

macro_rules! python {
    ($target:literal, $sha256:literal, $size:literal) => {
        Some(Download {
            url: concat!(
                "https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215-",
                $target,
                "-install_only_stripped.tar.gz"
            ),
            sha256: $sha256,
            size: $size,
        })
    };
}

/// A Python of the voice's own, so that none has to be installed. None where Piper's packages do not exist.
pub fn python(os: &str, arch: &str) -> Option<Download> {
    match (os, arch) {
        ("windows", "x86_64") => python!(
            "x86_64-pc-windows-msvc",
            "8eeb270d51cc9cd544cb6c314719f170b251859b61016ec7915494d016ef5932",
            22_419_587
        ),
        ("macos", "aarch64") => python!(
            "aarch64-apple-darwin",
            "d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8",
            22_986_874
        ),
        ("linux", "x86_64") => python!(
            "x86_64-unknown-linux-gnu",
            "ff74eb4cbfedf13968cb04545b4626bbcd1c05bf976f7dbaa625cb5143ef44b7",
            31_647_691
        ),
        _ => None,
    }
}

macro_rules! voice {
    ($file:literal) => {
        concat!(
            "https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/de/de_DE/thorsten/medium/",
            $file
        )
    };
}

/// Thorsten in "medium": all recordings it was trained from are CC0, those of its base voice too. "high" was
/// trained from the Lessac voice, whose recordings are for research only.
pub const MODEL: Download = Download {
    url: voice!("de_DE-thorsten-medium.onnx"),
    sha256: "fd270eb3d1ebf91d763f8a0f949b1b1bebdfefaea18c3aaf8577dd34536e064f",
    size: 63_221_984,
};
pub const MODEL_CONFIG: Download = Download {
    url: voice!("de_DE-thorsten-medium.onnx.json"),
    sha256: "e5bb7410dcbbcc0be6f4544f6bc66612b315ab5cb3099ec44bb46d860bc7cca9",
    size: 6_455,
};
