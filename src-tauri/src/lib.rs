// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::sync::mpsc::channel;

#[derive(Debug, Serialize, Deserialize)]
pub struct FileEntry {
    name: String,
    #[serde(rename = "isDirectory")]
    is_directory: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ReadResult {
    success: bool,
    content: Option<String>,
    error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct WriteResult {
    success: bool,
    error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ReaddirResult {
    success: bool,
    files: Option<Vec<FileEntry>>,
    error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExistsResult {
    success: bool,
    exists: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct OpenDialogResult {
    canceled: bool,
    file_paths: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SaveDialogResult {
    canceled: bool,
    file_path: String,
}

// 打开文件夹对话框
#[tauri::command]
async fn open_file_dialog(app: tauri::AppHandle) -> Result<OpenDialogResult, String> {
    use tauri_plugin_dialog::DialogExt;

    let (tx, rx) = channel();
    let tx_clone = tx.clone();

    app.dialog().file().pick_folder(move |folder_path| {
        let result = match folder_path {
            Some(path) => OpenDialogResult {
                canceled: false,
                file_paths: vec![path.to_string()],
            },
            None => OpenDialogResult {
                canceled: true,
                file_paths: vec![],
            },
        };
        let _ = tx_clone.send(result);
    });

    // 在后台线程中等待结果，避免阻塞主线程
    let handle = std::thread::spawn(move || {
        rx.recv().map_err(|e| format!("接收错误：{}", e))
    });

    // 使用 tokio 的 spawn_blocking 来等待结果
    let result = tokio::task::spawn_blocking(move || {
        handle.join().map_err(|_| "线程错误".to_string())?
    })
    .await
    .map_err(|e| format!("任务错误：{}", e))?;

    Ok(result?)
}

// 打开文件对话框（支持选择文件）
#[tauri::command]
async fn open_files_dialog(app: tauri::AppHandle) -> Result<OpenDialogResult, String> {
    use tauri_plugin_dialog::DialogExt;

    let (tx, rx) = channel();
    let tx_clone = tx.clone();

    app.dialog().file()
        .add_filter("Text Files", &["txt", "md"])
        .add_filter("Word Documents", &["docx"])
        .add_filter("All Files", &["*"])
        .pick_file(move |file_path| {
            let result = match file_path {
                Some(path) => OpenDialogResult {
                    canceled: false,
                    file_paths: vec![path.to_string()],
                },
                None => OpenDialogResult {
                    canceled: true,
                    file_paths: vec![],
                },
            };
            let _ = tx_clone.send(result);
        });

    // 在后台线程中等待结果
    let handle = std::thread::spawn(move || {
        rx.recv().map_err(|e| format!("接收错误：{}", e))
    });

    let result = tokio::task::spawn_blocking(move || {
        handle.join().map_err(|_| "线程错误".to_string())?
    })
    .await
    .map_err(|e| format!("任务错误：{}", e))?;

    Ok(result?)
}

// 保存文件对话框
#[tauri::command]
async fn save_file_dialog(
    app: tauri::AppHandle,
    default_path: Option<String>,
    _filters: Option<serde_json::Value>,
) -> Result<SaveDialogResult, String> {
    use tauri_plugin_dialog::DialogExt;

    let (tx, rx) = channel();
    let tx_clone = tx.clone();

    let mut dialog = app.dialog().file();

    if let Some(path) = &default_path {
        dialog = dialog.set_file_name(path);
    }

    dialog.save_file(move |file_path| {
        let result = match file_path {
            Some(path) => SaveDialogResult {
                canceled: false,
                file_path: path.to_string(),
            },
            None => SaveDialogResult {
                canceled: true,
                file_path: String::new(),
            },
        };
        let _ = tx_clone.send(result);
    });

    // 在后台线程中等待结果
    let handle = std::thread::spawn(move || {
        rx.recv().map_err(|e| format!("接收错误：{}", e))
    });

    let result = tokio::task::spawn_blocking(move || {
        handle.join().map_err(|_| "线程错误".to_string())?
    })
    .await
    .map_err(|e| format!("任务错误：{}", e))?;

    Ok(result?)
}

// 读取文件
#[tauri::command]
async fn read_file(path: String) -> Result<ReadResult, String> {
    match fs::read_to_string(&path) {
        Ok(content) => Ok(ReadResult {
            success: true,
            content: Some(content),
            error: None,
        }),
        Err(e) => Ok(ReadResult {
            success: false,
            content: None,
            error: Some(e.to_string()),
        }),
    }
}

// 写入文件
#[tauri::command]
async fn write_file(path: String, content: String) -> Result<WriteResult, String> {
    if let Some(parent) = PathBuf::from(&path).parent() {
        if let Err(e) = fs::create_dir_all(parent) {
            return Ok(WriteResult {
                success: false,
                error: Some(format!("无法创建目录：{}", e)),
            });
        }
    }
    
    match fs::File::create(&path) {
        Ok(mut file) => match file.write_all(content.as_bytes()) {
            Ok(_) => Ok(WriteResult {
                success: true,
                error: None,
            }),
            Err(e) => Ok(WriteResult {
                success: false,
                error: Some(e.to_string()),
            }),
        },
        Err(e) => Ok(WriteResult {
            success: false,
            error: Some(e.to_string()),
        }),
    }
}

// 写入二进制文件
#[tauri::command]
async fn write_file_binary(path: String, base64_content: String) -> Result<WriteResult, String> {
    if let Some(parent) = PathBuf::from(&path).parent() {
        if let Err(e) = fs::create_dir_all(parent) {
            return Ok(WriteResult {
                success: false,
                error: Some(format!("无法创建目录：{}", e)),
            });
        }
    }
    
    let bytes = base64::Engine::decode(&base64::engine::general_purpose::STANDARD, &base64_content)
        .map_err(|e| format!("Base64 解码失败：{}", e))?;
    
    match fs::write(&path, bytes) {
        Ok(_) => Ok(WriteResult {
            success: true,
            error: None,
        }),
        Err(e) => Ok(WriteResult {
            success: false,
            error: Some(e.to_string()),
        }),
    }
}

// 读取目录
#[tauri::command]
async fn readdir(path: String) -> Result<ReaddirResult, String> {
    match fs::read_dir(&path) {
        Ok(entries) => {
            let files: Vec<FileEntry> = entries
                .filter_map(|entry| entry.ok())
                .map(|entry| {
                    let name = entry.file_name().to_string_lossy().to_string();
                    let is_directory = entry.path().is_dir();
                    FileEntry { name, is_directory }
                })
                .collect();
            
            Ok(ReaddirResult {
                success: true,
                files: Some(files),
                error: None,
            })
        }
        Err(e) => Ok(ReaddirResult {
            success: false,
            files: None,
            error: Some(e.to_string()),
        }),
    }
}

// 创建目录
#[tauri::command]
async fn mkdir(path: String) -> Result<WriteResult, String> {
    match fs::create_dir_all(&path) {
        Ok(_) => Ok(WriteResult {
            success: true,
            error: None,
        }),
        Err(e) => Ok(WriteResult {
            success: false,
            error: Some(e.to_string()),
        }),
    }
}

// 重命名/移动文件
#[tauri::command]
async fn rename(old_path: String, new_path: String) -> Result<WriteResult, String> {
    match fs::rename(&old_path, &new_path) {
        Ok(_) => Ok(WriteResult {
            success: true,
            error: None,
        }),
        Err(e) => Ok(WriteResult {
            success: false,
            error: Some(e.to_string()),
        }),
    }
}

// 删除文件
#[tauri::command]
async fn unlink(path: String) -> Result<WriteResult, String> {
    match fs::remove_file(&path) {
        Ok(_) => Ok(WriteResult {
            success: true,
            error: None,
        }),
        Err(e) => Ok(WriteResult {
            success: false,
            error: Some(e.to_string()),
        }),
    }
}

// 删除文件夹
#[tauri::command]
async fn rmdir(path: String) -> Result<WriteResult, String> {
    match fs::remove_dir_all(&path) {
        Ok(_) => Ok(WriteResult {
            success: true,
            error: None,
        }),
        Err(e) => Ok(WriteResult {
            success: false,
            error: Some(e.to_string()),
        }),
    }
}

// 检查文件/目录是否存在
#[tauri::command]
async fn exists(path: String) -> Result<ExistsResult, String> {
    let exists = std::path::Path::new(&path).exists();
    Ok(ExistsResult {
        success: true,
        exists,
    })
}

// AI API 代理（绕过 CORS）
#[tauri::command]
async fn call_ai_api(
    base_url: String,
    api_key: Option<String>,
    model: String,
    messages: Vec<serde_json::Value>,
    max_tokens: Option<u32>,
    temperature: Option<f32>,
    endpoint: Option<String>,
    is_lmstudio: Option<bool>,
) -> Result<serde_json::Value, String> {
    let client = reqwest::Client::new();
    
    let api_endpoint = endpoint.unwrap_or_else(|| "/chat/completions".to_string());
    let use_lmstudio_format = is_lmstudio.unwrap_or(false);
    
    // 构建请求体
    let request_body = if use_lmstudio_format {
        // LM Studio 格式：使用 input 和 system_prompt
        let user_message = messages.iter()
            .find(|m| m["role"].as_str() == Some("user"))
            .and_then(|m| m["content"].as_str())
            .unwrap_or("Hello");
        
        serde_json::json!({
            "model": model,
            "system_prompt": "You are a helpful assistant.",
            "input": user_message,
        })
    } else {
        // OpenAI 格式：使用 messages
        let mut body = serde_json::json!({
            "model": model,
            "messages": messages,
        });
        
        if let Some(tokens) = max_tokens {
            body["max_tokens"] = serde_json::json!(tokens);
        }
        if let Some(temp) = temperature {
            body["temperature"] = serde_json::json!(temp);
        }
        
        body
    };
    
    let mut request = client
        .post(format!("{}{}", base_url.trim_end_matches('/'), api_endpoint))
        .header("Content-Type", "application/json")
        .json(&request_body);
    
    if let Some(key) = api_key {
        if !key.is_empty() {
            request = request.header("Authorization", format!("Bearer {}", key));
        }
    }
    
    let response = request
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;
    
    let status = response.status();
    let text = response
        .text()
        .await
        .map_err(|e| format!("Read response failed: {}", e))?;
    
    if !status.is_success() {
        return Err(format!("API Error ({}): {}", status, text));
    }
    
    serde_json::from_str(&text)
        .map_err(|e| format!("Parse response failed: {}", e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            open_file_dialog,
            open_files_dialog,
            save_file_dialog,
            read_file,
            write_file,
            write_file_binary,
            readdir,
            mkdir,
            rename,
            unlink,
            rmdir,
            exists,
            call_ai_api,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
