//! Fenêtre de jeu intégrée : l'interface s'affiche dans une vraie fenêtre Windows (moteur WebView2,
//! fourni avec Windows 10 et 11) au lieu d'un onglet du navigateur.
//!
//! Le personnage, les objectifs et le réglage du son sont gardés dans `%APPDATA%\LoupGarou`,
//! et non par origine comme dans un navigateur : ils suivent donc le joueur d'une partie à l'autre,
//! même si le lien de l'hôte change à chaque séance.

use std::{
    collections::BTreeMap,
    path::PathBuf,
    sync::{Arc, Mutex},
};

use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    platform::windows::IconExtWindows,
    window::{Icon, WindowBuilder},
};
use wry::{http::Request, NewWindowResponse, WebContext, WebViewBuilder};

/// Clés du stockage du navigateur à conserver d'une séance à l'autre (pas le jeton de connexion,
/// propre à chaque serveur).
const CLES: &[&str] = &["lg-profil", "lg-stats", "lg-son", "lg-carte-cachee"];

fn dossier() -> PathBuf {
    std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| crate::root().join("data"))
        .join("LoupGarou")
}

fn fichier_stockage() -> PathBuf {
    dossier().join("stockage.json")
}

fn lire_stockage() -> BTreeMap<String, String> {
    std::fs::read_to_string(fichier_stockage())
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

/// Script exécuté avant ceux de la page : recopie le stockage gardé sur le disque (une fois par
/// ouverture de la fenêtre) et renvoie chaque modification au programme pour l'enregistrer.
fn script(stockage: &BTreeMap<String, String>, hote: Option<&str>) -> String {
    let seance = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
        .to_string();
    format!(
        r#"(() => {{
  const CLES = {cles}, snap = {snap}, seance = {seance};
  try {{
    if (localStorage.getItem('lg-seance') !== seance) {{
      for (const k of CLES) if (k in snap) localStorage.setItem(k, snap[k]);
      localStorage.setItem('lg-seance', seance);
    }}
  }} catch (e) {{}}
  const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem;
  const envoyer = (k, v) => {{ try {{ window.ipc.postMessage(JSON.stringify({{ k, v }})); }} catch (e) {{}} }};
  Storage.prototype.setItem = function (k, v) {{ set.call(this, k, v); if (CLES.includes(k)) envoyer(k, String(v)); }};
  Storage.prototype.removeItem = function (k) {{ rm.call(this, k); if (CLES.includes(k)) envoyer(k, null); }};
  window.__lgFenetre = true;
  window.__lgHote = {hote};
}})();"#,
        cles = serde_json::to_string(CLES).unwrap(),
        snap = serde_json::to_string(stockage).unwrap(),
        seance = serde_json::to_string(&seance).unwrap(),
        hote = serde_json::to_string(&hote).unwrap(),
    )
}

/// Ouvre la fenêtre sur `url` et ne rend la main qu'à sa fermeture (Ok), ou en cas d'échec
/// avant l'affichage (Err : WebView2 absent…), pour se rabattre sur le navigateur.
/// `hote` : mot de passe de l'hôte, pré-rempli quand c'est l'hôte qui ouvre sa propre partie.
pub fn ouvrir(url: &str, hote: Option<&str>) -> Result<(), String> {
    let _ = std::fs::create_dir_all(dossier());
    let stockage = Arc::new(Mutex::new(lire_stockage()));

    let event_loop = EventLoop::new();
    let mut fen = WindowBuilder::new()
        .with_title("La Nuit des Loups")
        .with_inner_size(LogicalSize::new(1280.0, 800.0))
        .with_min_inner_size(LogicalSize::new(800.0, 540.0))
        .with_maximized(true);
    if let Ok(icone) = Icon::from_resource(1, None) {
        fen = fen.with_window_icon(Some(icone));
    }
    let window = fen.build(&event_loop).map_err(|e| e.to_string())?;

    let mut contexte = WebContext::new(Some(dossier().join("WebView2")));
    let s = stockage.clone();
    let webview = WebViewBuilder::new_with_web_context(&mut contexte)
        .with_url(url)
        .with_initialization_script(script(&stockage.lock().unwrap(), hote))
        .with_ipc_handler(move |req: Request<String>| {
            let Ok(m) = serde_json::from_str::<serde_json::Value>(req.body()) else { return };
            let Some(k) = m["k"].as_str().filter(|k| CLES.contains(k)) else { return };
            let mut st = s.lock().unwrap();
            match m["v"].as_str() {
                Some(v) => st.insert(k.to_string(), v.to_string()),
                None => st.remove(k),
            };
            let _ = std::fs::write(fichier_stockage(), serde_json::to_string_pretty(&*st).unwrap_or_default());
        })
        .with_new_window_req_handler(|lien, _| {
            // un lien externe s'ouvre dans le navigateur, pas dans une fenêtre de plus
            if lien.starts_with("https://") || lien.starts_with("http://") {
                let _ = webbrowser(&lien);
            }
            NewWindowResponse::Deny
        })
        .build(&window)
        .map_err(|e| e.to_string())?;

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        let _ = &webview;
        if let Event::WindowEvent { event: WindowEvent::CloseRequested, .. } = event {
            // fermer la fenêtre quitte le jeu (et arrête le serveur de l'hôte)
            std::process::exit(0);
        }
    })
}

/// Ouvre une adresse dans le navigateur par défaut.
pub fn webbrowser(url: &str) -> std::io::Result<()> {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("cmd")
        .args(["/c", "start", ""])
        .arg(url)
        .creation_flags(crate::SANS_FENETRE)
        .spawn()
        .map(|_| ())
}
