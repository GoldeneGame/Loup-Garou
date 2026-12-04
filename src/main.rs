//! La Nuit des Loups — serveur de loup-garou hébergé sur le PC de l'hôte.
//!
//! On lance l'exe : il démarre le serveur, crée un lien Internet avec un tunnel Cloudflare et
//! ouvre le jeu dans sa propre fenêtre. Les joueurs ouvrent le lien dans leur navigateur, ou dans
//! la même fenêtre de jeu depuis le launcher Winton (`LoupGarou.exe --rejoindre <lien>`).

// Pas de console noire : le jeu a sa fenêtre ; une console est créée si besoin (mode navigateur).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod fenetre;
mod game;

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, State,
    },
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Router,
};
use game::{Game, Settings};
use serde::{Deserialize, Serialize};
use std::{
    net::UdpSocket,
    path::{Path as FsPath, PathBuf},
    sync::{Arc, Mutex, OnceLock},
    time::Duration,
};
#[cfg(windows)]
use std::os::windows::process::CommandExt;
use tokio::{
    io::{AsyncBufReadExt, BufReader},
    sync::mpsc,
};

// ------------------------------------------------------------------ configuration

#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
struct Config {
    port: u16,
    #[serde(rename = "motDePasseHote")]
    mot_de_passe: String,
    #[serde(rename = "tunnelCloudflare")]
    tunnel: bool,
    #[serde(rename = "ouvrirNavigateur")]
    navigateur: bool,
    /// Ouvrir le jeu dans sa propre fenêtre plutôt que dans le navigateur.
    #[serde(rename = "fenetreDeJeu")]
    fenetre: bool,
}

impl Default for Config {
    fn default() -> Self {
        Config { port: 3001, mot_de_passe: "lune".into(), tunnel: true, navigateur: true, fenetre: true }
    }
}

static ROOT: OnceLock<PathBuf> = OnceLock::new();

/// Dossier de l'exe (ou du projet pendant `cargo run`) : config.json et data/ y sont rangés.
pub fn root() -> &'static PathBuf {
    ROOT.get_or_init(|| {
        if let Ok(dir) = std::env::var("CARGO_MANIFEST_DIR") {
            return PathBuf::from(dir);
        }
        std::env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(FsPath::to_path_buf))
            .unwrap_or_else(|| PathBuf::from("."))
    })
}

fn load_config() -> Config {
    let path = root().join("config.json");
    let cfg: Config = std::fs::read_to_string(&path)
        .ok()
        .and_then(|s| serde_json::from_str(s.trim_start_matches('\u{feff}')).ok())
        .unwrap_or_default();
    let _ = std::fs::write(&path, serde_json::to_string_pretty(&cfg).unwrap_or_default());
    cfg
}

fn settings_path() -> PathBuf {
    root().join("data").join("reglages.json")
}

fn load_settings() -> Settings {
    let mut s: Settings = std::fs::read_to_string(settings_path())
        .ok()
        .and_then(|s| serde_json::from_str(s.trim_start_matches('\u{feff}')).ok())
        .unwrap_or_default();
    s.sanitize();
    s
}

/// Garde les derniers réglages de l'hôte pour la prochaine fois.
pub fn save_settings(s: &Settings) {
    let path = settings_path();
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let _ = std::fs::write(path, serde_json::to_string_pretty(s).unwrap_or_default());
}

// ------------------------------------------------------------------ fichiers de l'interface

macro_rules! fichiers {
    ($($nom:literal => $mime:literal),* $(,)?) => {
        /// L'interface est intégrée dans l'exe ; en développement, elle est relue sur le disque
        /// à chaque requête (il suffit de recharger la page après une modification).
        fn fichier(nom: &str) -> Option<(String, &'static str)> {
            match nom {
                $($nom => Some((
                    if cfg!(debug_assertions) {
                        std::fs::read_to_string(root().join("public").join($nom))
                            .unwrap_or_else(|_| include_str!(concat!("../public/", $nom)).to_string())
                    } else {
                        include_str!(concat!("../public/", $nom)).to_string()
                    },
                    $mime,
                )),)*
                _ => None,
            }
        }
    };
}

fichiers! {
    "index.html" => "text/html; charset=utf-8",
    "style.css" => "text/css; charset=utf-8",
    "roles.js" => "text/javascript; charset=utf-8",
    "cachets.js" => "text/javascript; charset=utf-8",
    "objectifs.js" => "text/javascript; charset=utf-8",
    "avatar.js" => "text/javascript; charset=utf-8",
    "village.js" => "text/javascript; charset=utf-8",
    "sound.js" => "text/javascript; charset=utf-8",
    "app.js" => "text/javascript; charset=utf-8",
    "icon.svg" => "image/svg+xml",
}

fn servir(nom: &str) -> Response {
    match fichier(nom) {
        Some((corps, mime)) => ([(header::CONTENT_TYPE, mime), (header::CACHE_CONTROL, "no-cache")], corps).into_response(),
        None => (StatusCode::NOT_FOUND, "Introuvable").into_response(),
    }
}

async fn index() -> Response {
    servir("index.html")
}

async fn statique(Path(nom): Path<String>) -> Response {
    servir(&nom)
}

// ------------------------------------------------------------------ connexions des joueurs

type Shared = Arc<Mutex<Game>>;

async fn ws(upgrade: WebSocketUpgrade, State(game): State<Shared>) -> Response {
    upgrade.max_message_size(64 * 1024).on_upgrade(move |socket| client(socket, game))
}

async fn client(mut socket: WebSocket, game: Shared) {
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();
    let conn = game.lock().unwrap().add_conn(tx);
    loop {
        tokio::select! {
            msg = socket.recv() => match msg {
                Some(Ok(Message::Text(t))) => game.lock().unwrap().handle(conn, t.as_str()),
                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                _ => {}
            },
            out = rx.recv() => match out {
                Some(s) => if socket.send(Message::Text(s.into())).await.is_err() { break },
                None => break,
            },
        }
    }
    game.lock().unwrap().remove_conn(conn);
}

// ------------------------------------------------------------------ tunnel Cloudflare

const CLOUDFLARED_URL: &str = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe";

/// Trouve cloudflared ; sous Windows, le télécharge à côté du programme s'il manque (une seule fois).
async fn find_cloudflared() -> Option<PathBuf> {
    let local = root().join(if cfg!(windows) { "cloudflared.exe" } else { "cloudflared" });
    if local.exists() {
        return Some(local);
    }
    if std::process::Command::new("cloudflared").creation_flags(SANS_FENETRE).arg("--version").output().is_ok() {
        return Some(PathBuf::from("cloudflared"));
    }
    if !cfg!(windows) {
        return None;
    }
    println!("  Téléchargement de cloudflared pour le lien Internet (une seule fois, ~60 Mo)…");
    let part = local.with_extension("part");
    let ok = tokio::process::Command::new("curl.exe")
        .creation_flags(SANS_FENETRE)
        .args(["-L", "-s", "-f", "-o"])
        .arg(&part)
        .arg(CLOUDFLARED_URL)
        .status()
        .await
        .is_ok_and(|s| s.success());
    if ok && std::fs::rename(&part, &local).is_ok() {
        println!("  cloudflared installé.\n");
        Some(local)
    } else {
        let _ = std::fs::remove_file(&part);
        println!("  Échec du téléchargement de cloudflared.");
        None
    }
}

async fn tunnel(port: u16, game: Shared) {
    let Some(bin) = find_cloudflared().await else {
        println!("  (cloudflared introuvable : pas de lien Internet automatique.");
        println!("   Installe-le avec :  winget install --id Cloudflare.cloudflared  puis relance.)\n");
        return;
    };
    println!("  Ouverture du lien Internet…");
    let child = tokio::process::Command::new(&bin)
        .creation_flags(SANS_FENETRE)
        .args(["tunnel", "--no-autoupdate", "--url", &format!("http://localhost:{port}")])
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .kill_on_drop(true)
        .spawn();
    let Ok(mut child) = child else {
        println!("  Impossible de lancer cloudflared.");
        return;
    };
    let mut _lignes = Vec::new();
    if let Some(out) = child.stdout.take() {
        _lignes.push(tokio::spawn(lire_tunnel(BufReader::new(out).lines(), game.clone())));
    }
    if let Some(err) = child.stderr.take() {
        _lignes.push(tokio::spawn(lire_tunnel(BufReader::new(err).lines(), game.clone())));
    }
    let _ = child.wait().await;
    let mut g = game.lock().unwrap();
    g.tunnel = None;
    g.broadcast();
}

async fn lire_tunnel<R: tokio::io::AsyncBufRead + Unpin>(mut lignes: tokio::io::Lines<R>, game: Shared) {
    while let Ok(Some(l)) = lignes.next_line().await {
        let Some(i) = l.find("https://") else { continue };
        let url: String = l[i..].chars().take_while(|c| c.is_ascii_alphanumeric() || ":/.-".contains(*c)).collect();
        if url.ends_with(".trycloudflare.com") && url != "https://api.trycloudflare.com" {
            println!("\n  🌍 Lien Internet à envoyer aux joueurs :  {url}\n");
            let mut g = game.lock().unwrap();
            g.tunnel = Some(url);
            g.broadcast();
        }
    }
}

/// Adresse du PC sur le réseau local (aucun paquet n'est envoyé).
fn ip_locale() -> Option<String> {
    let s = UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("8.8.8.8:80").ok()?;
    Some(s.local_addr().ok()?.ip().to_string())
}

// ------------------------------------------------------------------ démarrage

/// CREATE_NO_WINDOW : les programmes lancés (cloudflared, curl) n'ouvrent pas de console.
pub const SANS_FENETRE: u32 = 0x0800_0000;

#[cfg(windows)]
mod systeme {
    use windows_sys::Win32::{
        System::{Console::AllocConsole, JobObjects::*, Threading::GetCurrentProcess},
        UI::WindowsAndMessaging::{MessageBoxW, MB_ICONWARNING, MB_OK},
    };

    /// Console noire, pour le mode navigateur (elle affiche les adresses et le mot de passe).
    pub fn console() {
        unsafe { AllocConsole() };
    }

    /// Les programmes lancés (cloudflared) sont arrêtés avec le jeu, même s'il est fermé brutalement.
    pub fn lier_enfants() {
        unsafe {
            let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            if job.is_null() {
                return;
            }
            let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            SetInformationJobObject(
                job,
                JobObjectExtendedLimitInformation,
                &info as *const _ as *const _,
                std::mem::size_of_val(&info) as u32,
            );
            AssignProcessToJobObject(job, GetCurrentProcess());
            // le handle reste ouvert jusqu'à la fin du processus
        }
    }

    pub fn message(texte: &str) {
        let w = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
        let (t, titre) = (w(texte), w("La Nuit des Loups"));
        unsafe { MessageBoxW(std::ptr::null_mut(), t.as_ptr(), titre.as_ptr(), MB_OK | MB_ICONWARNING) };
    }
}

fn main() {
    #[cfg(windows)]
    systeme::lier_enfants();
    let args: Vec<String> = std::env::args().collect();

    // Joueur : `--rejoindre <lien>` ouvre la partie de l'hôte dans la fenêtre de jeu, sans serveur.
    if let Some(i) = args.iter().position(|a| a == "--rejoindre") {
        let lien = args.get(i + 1).map(|s| s.trim().to_string()).unwrap_or_default();
        let bas = lien.to_ascii_lowercase();
        if !(bas.starts_with("https://") || bas.starts_with("http://")) {
            systeme::message("Ce lien de partie n'est pas valide : il doit commencer par https:// ou http://.");
            return;
        }
        if let Err(e) = fenetre::ouvrir(&lien, None) {
            let _ = fenetre::webbrowser(&lien);
            eprintln!("Fenêtre de jeu impossible ({e}) : ouverture dans le navigateur.");
        }
        return;
    }

    let cfg = load_config();
    let en_fenetre = cfg.navigateur && cfg.fenetre;
    if !en_fenetre {
        systeme::console();
    }
    let rt = tokio::runtime::Runtime::new().expect("impossible de démarrer tokio");
    if !en_fenetre {
        rt.block_on(serveur(cfg, None));
        return;
    }

    // Le serveur tourne en arrière-plan ; la fenêtre de jeu occupe le fil principal.
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let mdp = cfg.mot_de_passe.clone();
    let fil = std::thread::spawn(move || rt.block_on(serveur(cfg, Some(tx))));
    match rx.recv() {
        Ok(Ok(url)) => {
            if let Err(e) = fenetre::ouvrir(&url, Some(&mdp)) {
                // pas de WebView2 : retour à l'ancien fonctionnement, console + navigateur
                systeme::console();
                println!("\n  (Fenêtre de jeu impossible : {e}. Ouverture dans le navigateur.)");
                println!("  Adresse : {url}   ·   mot de passe hôte : {mdp}");
                println!("  Laisse cette fenêtre ouverte pendant la partie (la fermer arrête le serveur).\n");
                let _ = fenetre::webbrowser(&url);
                let _ = fil.join();
            }
        }
        Ok(Err(e)) => systeme::message(&e),
        Err(_) => {}
    }
}

/// Démarre le serveur. `pret` reçoit l'adresse locale dès qu'il écoute (ou l'erreur), pour la fenêtre.
async fn serveur(cfg: Config, pret: Option<std::sync::mpsc::Sender<Result<String, String>>>) {
    let game: Shared = Arc::new(Mutex::new(Game::new(cfg.mot_de_passe.clone(), load_settings())));

    let app = Router::new()
        .route("/", get(index))
        .route("/ws", get(ws))
        .route("/{nom}", get(statique))
        .with_state(game.clone());

    let listener = match tokio::net::TcpListener::bind(("0.0.0.0", cfg.port)).await {
        Ok(l) => l,
        Err(e) => {
            let txt = format!(
                "Le port {} est déjà utilisé ({e}) : La Nuit des Loups est peut-être déjà ouverte.\n\
                 Ferme l'autre fenêtre, ou change \"port\" dans config.json.",
                cfg.port
            );
            if let Some(p) = pret {
                let _ = p.send(Err(txt));
                return;
            }
            println!("\n  {}\n", txt.replace('\n', "\n  "));
            tokio::time::sleep(Duration::from_secs(15)).await;
            std::process::exit(1);
        }
    };

    let url = format!("http://localhost:{}", cfg.port);
    let lan: Vec<String> = ip_locale().map(|ip| format!("http://{ip}:{}", cfg.port)).into_iter().collect();
    game.lock().unwrap().liens = lan.clone();

    println!("\n  🐺  La Nuit des Loups — les braseros de Winton sont allumés !\n");
    println!("  Sur ce PC          :  {url}");
    for l in &lan {
        println!("  Réseau local       :  {l}");
    }
    println!("  Mot de passe hôte  :  {}   (modifiable dans config.json)", cfg.mot_de_passe);
    println!("\n  Laisse cette fenêtre ouverte pendant la partie (la fermer arrête le serveur).\n");

    // Minuteries des phases
    let g = game.clone();
    tokio::spawn(async move {
        let mut t = tokio::time::interval(Duration::from_millis(250));
        loop {
            t.tick().await;
            let mut g = g.lock().unwrap();
            if g.tick() {
                g.broadcast();
            }
        }
    });

    match pret {
        Some(p) => {
            let _ = p.send(Ok(url.clone()));
        }
        None if cfg.navigateur => {
            let _ = fenetre::webbrowser(&url);
        }
        None => {}
    }
    if cfg.tunnel {
        tokio::spawn(tunnel(cfg.port, game.clone()));
    }

    let serveur = axum::serve(listener, app);
    tokio::select! {
        r = serveur => if let Err(e) = r { eprintln!("Erreur du serveur : {e}") },
        _ = tokio::signal::ctrl_c() => {},
    }
}
