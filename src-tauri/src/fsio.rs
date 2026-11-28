//! 文件读写：只做字节搬运，格式解析交给前端工具。

use std::fs;
use std::path::Path;

use serde::Serialize;

use crate::hexutil::{parse_hex, to_hex};

/// 单次读取上限，避免误选大文件把界面拖死。
const MAX_READ: u64 = 64 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePayload {
    name: String,
    size: usize,
    hex: String,
}

#[tauri::command]
pub fn read_file_hex(path: String) -> Result<FilePayload, String> {
    let p = Path::new(&path);
    if !p.is_file() {
        return Err(format!("文件不存在：{path}"));
    }

    let meta = fs::metadata(p).map_err(|e| format!("读取 {path} 失败：{e}"))?;
    if meta.len() > MAX_READ {
        return Err(format!(
            "文件 {:.1} MB 超过 64 MB 上限",
            meta.len() as f64 / 1_048_576.0
        ));
    }

    let bytes = fs::read(p).map_err(|e| format!("读取 {path} 失败：{e}"))?;
    let name = p
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path.clone());

    Ok(FilePayload {
        name,
        size: bytes.len(),
        hex: to_hex(&bytes),
    })
}

/// 写入前自动建目录；返回实际写入字节数。
#[tauri::command]
pub fn write_file_hex(path: String, hex: String) -> Result<usize, String> {
    let bytes = parse_hex(&hex)?;
    let p = Path::new(&path);

    if let Some(parent) = p.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("创建目录失败：{e}"))?;
        }
    }

    fs::write(p, &bytes).map_err(|e| format!("写入 {path} 失败：{e}"))?;
    Ok(bytes.len())
}
