// Intègre l'icône du loup dans LoupGarou.exe (Explorateur, raccourcis, barre des tâches, Winton).
//  - MSVC (GitHub Actions) : winresource, qui trouve rc.exe tout seul ;
//  - MinGW (ce PC) : windres est appelé directement, avec des chemins relatifs,
//    car il gère mal les espaces dans le chemin du projet (« Projet Claude »).
use std::{env, fs, path::PathBuf, process::Command};

fn main() {
    println!("cargo:rerun-if-changed=assets/loup.ico");
    println!("cargo:rerun-if-changed=build.rs");
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    if env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/loup.ico")
            .set("ProductName", "La Nuit des Loups")
            .set("FileDescription", "La Nuit des Loups - loup-garou en ligne")
            .set("OriginalFilename", "LoupGarou.exe");
        res.compile().expect("impossible d'intégrer l'icône");
        return;
    }
    let out = PathBuf::from(env::var("OUT_DIR").unwrap());
    // MinGW : la fenêtre de jeu (WebView2) a besoin de WebView2Loader.dll à côté de l'exe
    // (avec MSVC, elle est intégrée à l'exe). On la dépose dans target/<profil>/.
    println!("cargo:rerun-if-changed=assets/WebView2Loader.dll");
    if let Some(profil) = out.ancestors().find(|p| p.file_name().is_some_and(|n| n == "build")).and_then(|p| p.parent()) {
        let dll = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap()).join("assets").join("WebView2Loader.dll");
        if let Err(e) = fs::copy(&dll, profil.join("WebView2Loader.dll")) {
            println!("cargo:warning=WebView2Loader.dll non copiée vers {}: {e}", profil.display());
        }
    }
    let icon = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap()).join("assets").join("loup.ico");
    fs::copy(&icon, out.join("loup.ico")).unwrap();
    let version = env::var("CARGO_PKG_VERSION").unwrap();
    let v = version.replace('.', ",") + ",0";
    let rc = format!(
        r#"1 ICON "loup.ico"
1 VERSIONINFO
FILEVERSION {v}
PRODUCTVERSION {v}
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040C04B0"
    BEGIN
      VALUE "FileDescription", "La Nuit des Loups - loup-garou en ligne"
      VALUE "ProductName", "La Nuit des Loups"
      VALUE "FileVersion", "{version}"
      VALUE "ProductVersion", "{version}"
      VALUE "OriginalFilename", "LoupGarou.exe"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x040C, 1200
  END
END
"#
    );
    fs::write(out.join("loup.rc"), rc).unwrap();
    let status = Command::new("windres")
        .current_dir(&out)
        .args(["-O", "coff", "-i", "loup.rc", "-o", "loup_res.o"])
        .status()
        .expect("windres introuvable (MinGW doit être dans le PATH)");
    assert!(status.success(), "windres a échoué");
    println!("cargo:rustc-link-arg-bins={}", out.join("loup_res.o").display());
}
