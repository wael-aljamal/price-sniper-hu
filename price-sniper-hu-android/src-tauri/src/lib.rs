use serde_json::Value;
use tauri_plugin_sql::{Migration, MigrationKind};

/// Native Rust HTTP lookup to GVH Árfigyelő (bypasses browser CORS — zero custom backend needed on Android)
#[tauri::command]
async fn gvh_fetch_category(category_id: u32, limit: Option<u32>) -> Result<Value, String> {
    let lim = limit.unwrap_or(24);
    let url = format!(
        "https://arfigyelo.gvh.hu/api/products-by-category/{}?limit={}&offset=0",
        category_id, lim
    );
    let client = reqwest::Client::builder()
        .user_agent("PriceSniperHU-Android/0.1")
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
    resp.json::<Value>().await.map_err(|e| e.to_string())
}

/// Native Rust HTTP lookup to UPCitemdb free trial API (100 req/day, browser CORS-blocked, works natively on Android)
#[tauri::command]
async fn upcitemdb_lookup(upc: String) -> Result<Value, String> {
    let clean: String = upc.chars().filter(|c| c.is_ascii_digit()).collect();
    let url = format!("https://api.upcitemdb.com/prod/trial/lookup?upc={}", clean);
    let client = reqwest::Client::new();
    let resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
    resp.json::<Value>().await.map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_price_sniper_tables",
        sql: r#"
            CREATE TABLE IF NOT EXISTS price_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id TEXT,
                ean TEXT,
                name TEXT NOT NULL,
                store TEXT NOT NULL,
                price_huf INTEGER NOT NULL,
                paid_date TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS watchlist_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id TEXT UNIQUE,
                ean TEXT,
                name TEXT NOT NULL,
                target_huf INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS basket_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id TEXT UNIQUE,
                ean TEXT,
                name TEXT NOT NULL,
                qty INTEGER NOT NULL DEFAULT 1
            );
        "#,
        kind: MigrationKind::Up,
    }];

    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:price_sniper_hu.db", migrations)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            gvh_fetch_category,
            upcitemdb_lookup
        ]);

    #[cfg(target_os = "android")]
    {
        builder = builder.plugin(tauri_plugin_barcode_scanner::init());
    }

    builder
        .run(tauri::generate_context!())
        .expect("error while running Price Sniper HU");
}
