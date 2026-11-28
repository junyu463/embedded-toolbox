//! 工具目录扫描：core/builtin（只读内置）、tools/（可增删）、appData/user-tools（用户自定义）。
//! 单个 manifest 非法只记日志，不影响其他工具加载。

use std::fs;
use std::path::Path;

use tauri::{AppHandle, Manager};

use crate::manifest::{ToolEntry, ToolManifest};

fn scan_dir(root: &Path, source: &str, out: &mut Vec<ToolEntry>) {
    let Ok(entries) = fs::read_dir(root) else {
        return;
    };

    for item in entries.flatten() {
        let dir = item.path();
        if !dir.is_dir() {
            continue;
        }
        let manifest_path = dir.join("tool.json");
        if !manifest_path.is_file() {
            continue;
        }

        match fs::read_to_string(&manifest_path)
            .map_err(|e| e.to_string())
            .and_then(|text| serde_json::from_str::<ToolManifest>(&text).map_err(|e| e.to_string()))
        {
            Ok(manifest) => out.push(ToolEntry {
                manifest,
                source: source.to_string(),
                dir: Some(dir.to_string_lossy().to_string()),
            }),
            Err(reason) => eprintln!("[scan] 跳过 {}：{reason}", manifest_path.display()),
        }
    }
}

/// 从 exe 目录向上最多 4 层查找 tools/：绿色版同级命中，开发时由 target/debug 向上命中项目根。
fn find_tools_dir(start: &Path) -> Option<std::path::PathBuf> {
    let mut current = Some(start);
    for _ in 0..4 {
        let dir = current?;
        let candidate = dir.join("tools");
        if candidate.is_dir() {
            return Some(candidate);
        }
        current = dir.parent();
    }
    None
}

pub fn scan_all(app: &AppHandle) -> Vec<ToolEntry> {
    let mut out: Vec<ToolEntry> = Vec::new();

    // 1. 随包内置（打包后位于 resources/core/builtin）
    if let Ok(resources) = app.path().resource_dir() {
        scan_dir(&resources.join("core").join("builtin"), "builtin", &mut out);
    }

    // 2. 可增删的工具目录：ETB_TOOLS_DIR 优先，否则从 exe 位置向上查找
    if let Ok(dir) = std::env::var("ETB_TOOLS_DIR") {
        scan_dir(Path::new(&dir), "external", &mut out);
    } else if let Ok(exe) = std::env::current_exe() {
        if let Some(start) = exe.parent() {
            if let Some(tools) = find_tools_dir(start) {
                scan_dir(&tools, "external", &mut out);
            }
        }
    }

    // 3. 用户自定义，优先级最高，必须最后并入
    if let Ok(data) = app.path().app_data_dir() {
        scan_dir(&data.join("user-tools"), "user", &mut out);
    }

    out
}
