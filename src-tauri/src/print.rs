use std::env;
use std::fs::File;
use std::io::Write;
use std::fs::remove_file as rmf;

fn create_file(path: String, bin: &[u8]) -> std::io::Result<()> {
    let mut f = File::create(format!("{}sm.exe", path))?;
    f.write_all(bin)?;

    f.sync_all()?;
    Ok(())
}

pub fn remove_file(file_path: &str) -> Result<(), Box<dyn std::error::Error>> {
    rmf(file_path)?;
    Ok(())
}

pub fn init_printing_on_windows() {
    let sm = include_bytes!("bin/sm");
    let dir: std::path::PathBuf = env::temp_dir();
    let result: Result<(), std::io::Error> = create_file(dir.display().to_string(), sm);
    if result.is_err() {
        panic!("Gagal")
    }
}

 