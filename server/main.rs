use axum::{Json, Router, routing::get};
use serde_json::json;
use tower_http::services::ServeDir;

async fn realm_config() -> Json<serde_json::Value> {
    let seconds = std::env::var("REALM_SECONDS").ok()
        .and_then(|s| s.parse::<u32>().ok()).unwrap_or(120).clamp(10, 3600);
    Json(json!({"cycle":seconds,"stops":[0,30,55,75,95,120]}))
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let port = std::env::var("PORT").unwrap_or_else(|_| "8787".into());
    let listener = tokio::net::TcpListener::bind(format!("127.0.0.1:{port}")).await?;
    let app = Router::new()
        .route("/api/realms",get(realm_config))
        .route("/api/health",get(|| async {Json(json!({"ok":true}))}))
        .fallback_service(ServeDir::new("dist"));
    println!("Thương Khung Bảng • http://{}",listener.local_addr()?);
    axum::serve(listener, app).await
}
