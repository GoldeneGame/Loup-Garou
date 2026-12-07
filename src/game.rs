//! Règles et déroulement d'une partie de loup-garou.
//!
//! Tout se décide ici, côté serveur : chaque joueur ne reçoit que ce qu'il a le droit de voir
//! (son rôle, les loups entre eux, les visions de la voyante…). Impossible de tricher en
//! fouillant le navigateur.
//!
//! Pour ajouter un rôle : une variante dans `Role` (+ `nom`, `unique`), son étape de nuit
//! dans `NUIT` si besoin, son action dans `action`, et sa fiche dans `public/roles.js`.

use rand::{seq::SliceRandom, thread_rng, Rng};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet, VecDeque};
use std::time::{Duration, Instant};
use tokio::sync::mpsc::UnboundedSender;

// ------------------------------------------------------------------ rôles

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    LoupGarou,
    Villageois,
    Voyante,
    Sorciere,
    Chasseur,
    Cupidon,
    PetiteFille,
    Voleur,
    LoupBlanc,
    EnfantSauvage,
    LoupNoir,
    Fossoyeur,
    BoucEmissaire,
    Mentaliste,
    Ange,
    JoueurFlute,
    Garde,
}

impl Role {
    pub fn nom(self) -> &'static str {
        match self {
            Role::LoupGarou => "Loup-Garou",
            Role::Villageois => "Wintonien",
            Role::Voyante => "Voyante",
            Role::Sorciere => "Sorcière",
            Role::Chasseur => "Chasseur",
            Role::Cupidon => "Cupidon",
            Role::PetiteFille => "Petite Fille",
            Role::Voleur => "Voleur",
            Role::LoupBlanc => "Loup Blanc",
            Role::EnfantSauvage => "Enfant Sauvage",
            Role::LoupNoir => "Loup Noir",
            Role::Fossoyeur => "Fossoyeur",
            Role::BoucEmissaire => "Bouc Émissaire",
            Role::Mentaliste => "Mentaliste",
            Role::Ange => "Ange",
            Role::JoueurFlute => "Joueur de Flûte",
            Role::Garde => "Garde",
        }
    }
    /// Se réveille avec la meute (le Loup Blanc aussi, même s'il joue pour lui seul).
    pub fn loup(self) -> bool {
        matches!(self, Role::LoupGarou | Role::LoupBlanc | Role::LoupNoir)
    }
    /// Joue pour lui seul.
    pub fn solitaire(self) -> bool {
        matches!(self, Role::LoupBlanc | Role::Ange | Role::JoueurFlute)
    }
    /// Membre de la meute qui gagne avec elle (tous les loups sauf le Loup Blanc).
    pub fn meute(self) -> bool {
        matches!(self, Role::LoupGarou | Role::LoupNoir)
    }
    /// Rôle présent au plus une fois dans la partie.
    fn unique(self) -> bool {
        !matches!(self, Role::LoupGarou | Role::Villageois)
    }
}

// ------------------------------------------------------------------ réglages de l'hôte

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    /// Nombre de cartes de chaque rôle ; les Wintoniens complètent automatiquement.
    pub roles: BTreeMap<Role, u32>,
    pub capitaine: bool,
    pub reveler_roles: bool,
    pub morts_voient_tout: bool,
    pub sorciere_se_sauve: bool,
    pub risque_petite_fille: u32,
    pub duree_nuit: u32,
    /// Temps libre avant le vote : on se promène, puis on s'assied sur un rondin.
    pub conseil: bool,
    pub duree_debat: u32,
    pub duree_vote: u32,
    pub hote_joue: bool,
    /// Les voix restent secrètes pendant le vote, puis sont dépouillées une à une.
    pub vote_secret: bool,
    /// Pendant la nuit des loups, les villageois peuvent guetter à leur fenêtre.
    pub guetteurs: bool,
}

impl Default for Settings {
    fn default() -> Self {
        let mut roles = BTreeMap::new();
        roles.insert(Role::LoupGarou, 2);
        roles.insert(Role::Voyante, 1);
        roles.insert(Role::Sorciere, 1);
        roles.insert(Role::Chasseur, 1);
        Settings {
            roles,
            capitaine: true,
            reveler_roles: true,
            morts_voient_tout: false,
            sorciere_se_sauve: true,
            risque_petite_fille: 20,
            duree_nuit: 40,
            conseil: true,
            duree_debat: 180,
            duree_vote: 60,
            hote_joue: true,
            vote_secret: true,
            guetteurs: true,
        }
    }
}

impl Settings {
    pub fn sanitize(&mut self) {
        self.roles.remove(&Role::Villageois);
        for (r, n) in self.roles.iter_mut() {
            *n = if r.unique() { (*n).min(1) } else { (*n).min(12) };
        }
        self.roles.retain(|_, n| *n > 0);
        self.risque_petite_fille = self.risque_petite_fille.min(100);
        self.duree_nuit = self.duree_nuit.clamp(15, 300);
        self.duree_debat = self.duree_debat.clamp(20, 1200);
        self.duree_vote = self.duree_vote.clamp(15, 300);
    }
    fn count(&self, r: Role) -> u32 {
        self.roles.get(&r).copied().unwrap_or(0)
    }
    /// Paquet de cartes pour `n` joueurs (+2 cartes au centre si le Voleur est en jeu).
    fn deck(&self, n: usize) -> Result<Vec<Role>, String> {
        if n < 3 {
            return Err("Il faut au moins 3 joueurs.".into());
        }
        let total = n + if self.count(Role::Voleur) > 0 { 2 } else { 0 };
        let mut deck = Vec::new();
        for (r, c) in &self.roles {
            for _ in 0..*c {
                deck.push(*r);
            }
        }
        let loups = (self.count(Role::LoupGarou) + self.count(Role::LoupBlanc) + self.count(Role::LoupNoir)) as usize;
        if self.count(Role::LoupGarou) + self.count(Role::LoupNoir) == 0 {
            return Err("Il faut au moins un Loup-Garou.".into());
        }
        if loups * 2 >= n {
            return Err(format!("Trop de loups ({loups}) pour {n} joueurs : il en faut moins de la moitié."));
        }
        if deck.len() > total {
            return Err(format!("{} rôles choisis pour seulement {} cartes : retire des rôles.", deck.len(), total));
        }
        while deck.len() < total {
            deck.push(Role::Villageois);
        }
        Ok(deck)
    }
}

// ------------------------------------------------------------------ état de la partie

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Phase {
    Lobby,
    Distribution,
    Voleur,
    Cupidon,
    Amoureux,
    Voyante,
    EnfantSauvage,
    Garde,
    Loups,
    LoupNoir,
    LoupBlanc,
    Sorciere,
    JoueurFlute,
    Aube,
    Chasseur,
    Fossoyeur,
    Succession,
    Election,
    Debat,
    Vote,
    Depouillement,
    Departage,
    Verdict,
    Fin,
}

/// Dépouillement : pause avant le premier bulletin, puis un bulletin toutes les… (secondes).
const DEPOUILLEMENT_DEBUT: f32 = 2.0;
const DEPOUILLEMENT_PAS: f32 = 1.6;

/// Ordre des réveils pendant la nuit.
const NUIT: [Phase; 11] = [
    Phase::Voleur,
    Phase::Cupidon,
    Phase::Amoureux,
    Phase::EnfantSauvage,
    Phase::Voyante,
    Phase::Garde,
    Phase::Loups,
    Phase::LoupNoir,
    Phase::LoupBlanc,
    Phase::Sorciere,
    Phase::JoueurFlute,
];

impl Phase {
    fn de_nuit(self) -> bool {
        matches!(self, Phase::Distribution) || NUIT.contains(&self)
    }
}

#[derive(Clone, Copy)]
enum Cause {
    Nuit,
    Vote,
    Chasseur,
    Chagrin,
}

#[derive(Clone, Copy)]
enum Interruption {
    Chasseur(u32),
    Succession(u32),
    Fossoyeur(u32),
}

#[derive(Clone, Copy, PartialEq)]
enum Ensuite {
    Jour,
    Nuit,
}

pub struct Player {
    pub id: u32,
    token: String,
    name: String,
    avatar: Value,
    host: bool,
    spectator: bool,
    role: Option<Role>,
    alive: bool,
    lover: Option<u32>,
    notes: Vec<String>,
    known: HashSet<u32>,
    ready: bool,
    /// Position libre pendant le débat (en rayons du cercle, depuis le puits), et rondin où il est assis.
    pos: Option<(f32, f32)>,
    siege: Option<usize>,
    parti_depuis: Option<Instant>,
    /// Ce que dit sa pierre tombale (« Exécuté·e au jour 2 »…).
    epitaphe: Option<String>,
}

impl Player {
    fn en_jeu(&self) -> bool {
        !self.spectator && self.role.is_some()
    }
    fn vivant(&self) -> bool {
        self.en_jeu() && self.alive
    }
    fn est(&self, r: Role) -> bool {
        self.role == Some(r)
    }
}

struct Conn {
    tx: UnboundedSender<String>,
    player: Option<u32>,
}

#[derive(Clone, Serialize)]
struct ChatMsg {
    ch: &'static str,
    from: Option<u32>,
    name: String,
    text: String,
    /// Chuchotement : seuls ces joueurs l'entendent.
    #[serde(skip_serializing_if = "Option::is_none")]
    to: Option<Vec<u32>>,
}

pub struct Game {
    pub password: String,
    pub liens: Vec<String>,
    pub tunnel: Option<String>,
    pub settings: Settings,
    conns: HashMap<u64, Conn>,
    next_conn: u64,
    players: Vec<Player>,
    next_pid: u32,
    phase: Phase,
    deadline: Option<Instant>,
    /// Étape jouée « à vide » (rôle mort ou resté au centre) : on attend quand même,
    /// pour ne rien révéler aux autres joueurs.
    dummy: bool,
    acted: bool,
    night: u32,
    day: u32,
    extra: Vec<Role>,
    wolf_votes: HashMap<u32, u32>,
    votes: HashMap<u32, u32>,
    victim: Option<u32>,
    potion_vie: bool,
    potion_mort: bool,
    saved: bool,
    poisoned: Option<u32>,
    pf_spying: bool,
    pf_rolled: bool,
    /// Joueurs à égalité au vote, que le Maire doit départager.
    tied: Vec<u32>,
    /// Loup tué cette nuit par le Loup Blanc.
    lb_victim: Option<u32>,
    /// Le modèle choisi par l'Enfant Sauvage.
    modele: Option<u32>,
    /// Le Loup Noir n'a pas encore utilisé son infection.
    infection: bool,
    /// Joueurs envoûtés par le Joueur de Flûte.
    charmes: HashSet<u32>,
    /// L'Ange exécuté au premier vote : il gagne.
    ange_gagne: Option<u32>,
    /// Protégé du Garde cette nuit, et celui de la nuit d'avant (pas deux fois de suite).
    protege: Option<u32>,
    dernier_protege: Option<u32>,
    captain: Option<u32>,
    interruptions: VecDeque<Interruption>,
    actor: Option<u32>,
    ensuite: Ensuite,
    log: Vec<Value>,
    chat: Vec<ChatMsg>,
    chat_epoch: u32,
    winners: Option<(String, Vec<u32>)>,
    /// Les bulletins, dans l'ordre où on les dépouille.
    urne: Vec<(u32, u32)>,
    /// Qui a déjà guetté à sa fenêtre cette nuit.
    guetteurs: HashSet<u32>,
    /// Le récit de la partie, révélé à la fin.
    chronique: Vec<String>,
}

type R = Result<(), String>;

fn err<T>(s: &str) -> Result<T, String> {
    Err(s.to_string())
}

impl Game {
    pub fn new(password: String, settings: Settings) -> Self {
        Game {
            password,
            liens: Vec::new(),
            tunnel: None,
            settings,
            conns: HashMap::new(),
            next_conn: 1,
            players: Vec::new(),
            next_pid: 1,
            phase: Phase::Lobby,
            deadline: None,
            dummy: false,
            acted: false,
            night: 0,
            day: 0,
            extra: Vec::new(),
            wolf_votes: HashMap::new(),
            votes: HashMap::new(),
            victim: None,
            potion_vie: true,
            potion_mort: true,
            saved: false,
            poisoned: None,
            pf_spying: false,
            pf_rolled: false,
            tied: vec![],
            lb_victim: None,
            modele: None,
            infection: true,
            charmes: HashSet::new(),
            ange_gagne: None,
            protege: None,
            dernier_protege: None,
            captain: None,
            interruptions: VecDeque::new(),
            actor: None,
            ensuite: Ensuite::Nuit,
            log: Vec::new(),
            chat: Vec::new(),
            chat_epoch: 0,
            winners: None,
            urne: Vec::new(),
            guetteurs: HashSet::new(),
            chronique: Vec::new(),
        }
    }

    // ------------------------------------------------------------ connexions

    pub fn add_conn(&mut self, tx: UnboundedSender<String>) -> u64 {
        let id = self.next_conn;
        self.next_conn += 1;
        self.conns.insert(id, Conn { tx, player: None });
        id
    }

    pub fn remove_conn(&mut self, conn: u64) {
        if let Some(c) = self.conns.remove(&conn) {
            if let Some(pid) = c.player {
                if !self.connected(pid) {
                    if let Some(p) = self.pm(pid) {
                        p.parti_depuis = Some(Instant::now());
                    }
                }
            }
        }
        self.broadcast();
    }

    fn connected(&self, pid: u32) -> bool {
        self.conns.values().any(|c| c.player == Some(pid))
    }

    fn send(&self, conn: u64, v: &Value) {
        if let Some(c) = self.conns.get(&conn) {
            let _ = c.tx.send(v.to_string());
        }
    }

    fn send_player(&self, pid: u32, v: &Value) {
        let s = v.to_string();
        for c in self.conns.values().filter(|c| c.player == Some(pid)) {
            let _ = c.tx.send(s.clone());
        }
    }

    pub fn broadcast(&self) {
        let mut cache: HashMap<Option<u32>, String> = HashMap::new();
        for c in self.conns.values() {
            let s = cache.entry(c.player).or_insert_with(|| self.view(c.player).to_string());
            let _ = c.tx.send(s.clone());
        }
    }

    // ------------------------------------------------------------ accès

    fn p(&self, id: u32) -> Option<&Player> {
        self.players.iter().find(|p| p.id == id)
    }
    fn pm(&mut self, id: u32) -> Option<&mut Player> {
        self.players.iter_mut().find(|p| p.id == id)
    }
    fn name(&self, id: u32) -> String {
        self.p(id).map(|p| p.name.clone()).unwrap_or_else(|| "?".into())
    }
    fn alive(&self, id: u32) -> bool {
        self.p(id).is_some_and(|p| p.vivant())
    }
    fn alive_ids(&self) -> Vec<u32> {
        self.players.iter().filter(|p| p.vivant()).map(|p| p.id).collect()
    }
    fn holder(&self, r: Role) -> Option<u32> {
        self.players.iter().find(|p| p.vivant() && p.est(r)).map(|p| p.id)
    }
    fn in_deck(&self, r: Role) -> bool {
        self.settings.count(r) > 0
    }
    fn is_wolf(&self, id: u32) -> bool {
        self.p(id).is_some_and(|p| p.en_jeu() && p.role.is_some_and(Role::loup))
    }
    fn a_charmer(&self, flute: u32) -> Vec<u32> {
        self.alive_ids().into_iter().filter(|&i| i != flute && !self.charmes.contains(&i)).collect()
    }
    /// Le Joueur de Flûte envoûte des joueurs ; tous les charmés se reconnaissent.
    fn charmer(&mut self, flute: u32, ids: &[u32]) {
        if ids.is_empty() {
            return;
        }
        self.charmes.extend(ids.iter().copied());
        let noms: Vec<String> = ids.iter().map(|&i| self.name(i)).collect();
        self.note(flute, format!("🎶 Nuit {} : tu as charmé {}.", self.night, noms.join(" et ")));
        let tous: Vec<u32> = self.charmes.iter().copied().filter(|&i| self.alive(i)).collect();
        let liste: Vec<String> = tous.iter().map(|&i| self.name(i)).collect();
        for &i in ids {
            self.note(i, format!("🎶 La flûte t'a envoûté·e. Les charmés : {}.", liste.join(", ")));
        }
        for &i in &tous {
            if !ids.contains(&i) {
                self.note(i, format!("🎶 De nouveaux charmés vous rejoignent : {}.", noms.join(", ")));
            }
        }
    }
    /// Prévient tous les loups vivants (sauf `sauf`).
    fn notes_meute(&mut self, sauf: u32, txt: String) {
        for p in self.players.iter_mut() {
            if p.id != sauf && p.alive && p.en_jeu() && p.role.is_some_and(Role::loup) {
                p.notes.push(txt.clone());
            }
        }
    }
    /// Le Loup Noir infecte la victime des loups : elle survit, mais devient Loup-Garou.
    fn infecter(&mut self, id: u32) {
        if let Some(p) = self.pm(id) {
            p.role = Some(Role::LoupGarou);
            p.notes.push("🖤 Cette nuit, le Loup Noir t'a mordu sans te tuer : tu es désormais un Loup-Garou !".into());
        }
        let txt = format!("🖤 Le Loup Noir a infecté {} : il rejoint la meute.", self.name(id));
        self.notes_meute(id, txt);
    }
    fn note(&mut self, id: u32, txt: String) {
        if let Some(p) = self.pm(id) {
            p.notes.push(txt);
        }
    }
    /// Ajoute une ligne au récit de la partie (secret jusqu'à la fin).
    fn conter(&mut self, text: String) {
        self.chronique.push(text);
    }

    /// « Lucas (Voyante) » : le nom et le rôle du moment, pour le récit.
    fn qui(&self, id: u32) -> String {
        let role = self.p(id).and_then(|p| p.role).unwrap_or(Role::Villageois);
        format!("{} ({})", self.name(id), role.nom())
    }

    fn push_log(&mut self, text: String, kind: &str) {
        self.log.push(json!({ "t": text, "k": kind }));
    }
    /// Voit tout : l'hôte qui ne joue pas, ou les morts/spectateurs si l'hôte l'a permis.
    fn omniscient(&self, v: &Player) -> bool {
        if self.phase == Phase::Lobby {
            return false;
        }
        (v.spectator && v.host) || ((v.spectator || !v.alive) && self.settings.morts_voient_tout)
    }
    fn goto(&mut self, phase: Phase, secs: f32) {
        self.phase = phase;
        self.acted = false;
        self.deadline = Some(Instant::now() + Duration::from_secs_f32(secs));
    }
    fn hurry(&mut self, secs: u64) {
        let soon = Instant::now() + Duration::from_secs(secs);
        if self.deadline.is_none_or(|d| d > soon) {
            self.deadline = Some(soon);
        }
    }

    // ------------------------------------------------------------ messages reçus

    pub fn handle(&mut self, conn: u64, text: &str) {
        let Ok(msg) = serde_json::from_str::<Value>(text) else { return };
        let kind = msg["type"].as_str().unwrap_or("");
        let res = match kind {
            "hello" => self.hello(conn, &msg),
            "join" => self.join(conn, &msg),
            _ => match self.conns.get(&conn).and_then(|c| c.player) {
                Some(pid) => self.action(pid, kind, &msg),
                None => Ok(()),
            },
        };
        if let Err(e) = res {
            self.send(conn, &json!({ "type": "error", "text": e }));
        }
        self.broadcast();
    }

    fn attach(&mut self, conn: u64, pid: u32) {
        if let Some(c) = self.conns.get_mut(&conn) {
            c.player = Some(pid);
        }
        let token = match self.pm(pid) {
            Some(p) => {
                p.parti_depuis = None;
                p.token.clone()
            }
            None => return,
        };
        self.send(conn, &json!({ "type": "welcome", "id": pid, "token": token }));
        let me = self.p(pid);
        let msgs: Vec<&ChatMsg> = self.chat.iter().filter(|m| self.can_read(me, m)).collect();
        self.send(conn, &json!({ "type": "chat_history", "msgs": msgs }));
    }

    fn hello(&mut self, conn: u64, msg: &Value) -> R {
        let token = msg["token"].as_str().unwrap_or("");
        match self.players.iter().find(|p| !token.is_empty() && p.token == token).map(|p| p.id) {
            Some(pid) => self.attach(conn, pid),
            None => self.send(conn, &json!({ "type": "need_join" })),
        }
        Ok(())
    }

    fn join(&mut self, conn: u64, msg: &Value) -> R {
        let name: String = msg["name"].as_str().unwrap_or("").trim().chars().take(20).collect();
        if name.is_empty() {
            return err("Choisis un nom.");
        }
        let low = name.to_lowercase();
        if self.players.iter().any(|p| p.name.to_lowercase() == low) {
            return err("Ce nom est déjà pris au village.");
        }
        let pw = msg["password"].as_str().unwrap_or("");
        let host = !pw.is_empty() && pw == self.password;
        if !pw.is_empty() && !host {
            return err("Mot de passe de l'hôte incorrect.");
        }
        if self.players.len() >= 30 {
            return err("Le village est plein (30 joueurs).");
        }
        let avatar = clean_avatar(&msg["avatar"]);
        let id = self.next_pid;
        self.next_pid += 1;
        let token: String = {
            let mut r = thread_rng();
            (0..24).map(|_| char::from(b"abcdefghijklmnopqrstuvwxyz0123456789"[r.gen_range(0..36)])).collect()
        };
        let spectator = self.phase != Phase::Lobby;
        self.players.push(Player {
            id,
            token,
            name: name.clone(),
            avatar,
            host,
            spectator,
            role: None,
            alive: true,
            lover: None,
            notes: Vec::new(),
            known: HashSet::new(),
            ready: false,
            pos: None,
            siege: None,
            parti_depuis: None,
            epitaphe: None,
        });
        let txt = if spectator {
            format!("👁 {name} observe la partie.")
        } else {
            format!("🔥 {name} rejoint la place du village.")
        };
        self.push_log(txt, "info");
        self.attach(conn, id);
        Ok(())
    }

    fn action(&mut self, pid: u32, kind: &str, msg: &Value) -> R {
        let host = self.p(pid).is_some_and(|p| p.host);
        let target = msg["target"].as_u64().map(|t| t as u32);
        match kind {
            "chat" => self.chat(pid, msg["ch"].as_str().unwrap_or(""), msg["text"].as_str().unwrap_or("")),
            "profile" => {
                // pendant une partie, chacun garde l'apparence qu'il avait au lancement
                if self.phase != Phase::Lobby {
                    return err("On ne change pas de tenue en pleine partie : attends le retour sur la place.");
                }
                let avatar = clean_avatar(&msg["avatar"]);
                if let Some(p) = self.pm(pid) {
                    p.avatar = avatar;
                }
                Ok(())
            }
            "host_login" => {
                if msg["password"].as_str() != Some(self.password.as_str()) {
                    return err("Mot de passe de l'hôte incorrect.");
                }
                if let Some(p) = self.pm(pid) {
                    p.host = true;
                }
                Ok(())
            }
            "settings" if host => {
                if self.phase != Phase::Lobby {
                    return err("Les réglages se changent entre deux parties.");
                }
                let mut s: Settings = serde_json::from_value(msg["settings"].clone()).map_err(|_| "Réglages invalides.".to_string())?;
                s.sanitize();
                self.settings = s;
                crate::save_settings(&self.settings);
                Ok(())
            }
            "kick" if host => {
                let t = target.ok_or("?")?;
                if t == pid {
                    return err("Tu ne peux pas t'exclure toi-même.");
                }
                if self.phase != Phase::Lobby && self.p(t).is_some_and(|p| p.en_jeu()) {
                    return err("On ne peut exclure un joueur qu'entre deux parties.");
                }
                let name = self.name(t);
                self.send_player(t, &json!({ "type": "kicked" }));
                for c in self.conns.values_mut().filter(|c| c.player == Some(t)) {
                    c.player = None;
                }
                self.players.retain(|p| p.id != t);
                self.push_log(format!("🚪 {name} a quitté le village."), "info");
                Ok(())
            }
            "start" if host => self.start(),
            "skip" if host => {
                if matches!(self.phase, Phase::Lobby | Phase::Fin) {
                    return Ok(());
                }
                self.deadline = None;
                self.timeout();
                Ok(())
            }
            "lobby" if host => {
                self.back_to_lobby();
                Ok(())
            }
            _ => self.game_action(pid, kind, msg, target),
        }
    }

    // ------------------------------------------------------------ actions de jeu

    fn game_action(&mut self, pid: u32, kind: &str, msg: &Value, target: Option<u32>) -> R {
        if matches!(kind, "chasseur" | "succession" | "fossoyeur") {
            return self.dead_action(pid, kind, target);
        }
        let Some(me) = self.p(pid) else { return Ok(()) };
        if !me.vivant() {
            return err("Les morts ne peuvent plus agir… mais ils peuvent parler entre eux.");
        }
        let my_role = me.role;
        let ph = self.phase;
        let mine = |r: Role| my_role == Some(r);
        match (kind, ph) {
            ("voleur", Phase::Voleur) if mine(Role::Voleur) && !self.acted => {
                let choice = msg["choice"].as_u64().map(|c| c as usize);
                let deux_loups = self.extra.iter().all(|r| r.loup());
                match choice {
                    Some(i) if i < self.extra.len() => {
                        let new = self.extra[i];
                        self.extra[i] = Role::Voleur;
                        if let Some(p) = self.pm(pid) {
                            p.role = Some(new);
                        }
                        self.note(pid, format!("🃏 Tu as volé la carte {} : c'est désormais ton rôle.", new.nom()));
                    }
                    _ if deux_loups => return err("Les deux cartes sont des Loups-Garous : tu dois en prendre une."),
                    _ => self.note(pid, "🃏 Tu as gardé ta carte de Voleur (tu joues comme un villageois).".into()),
                }
                self.acted = true;
                self.next_night(Some(Phase::Voleur));
                Ok(())
            }
            ("cupidon", Phase::Cupidon) if mine(Role::Cupidon) && !self.acted => {
                let a = msg["a"].as_u64().map(|x| x as u32).ok_or("?")?;
                let b = msg["b"].as_u64().map(|x| x as u32).ok_or("?")?;
                if a == b || !self.alive(a) || !self.alive(b) {
                    return err("Choisis deux villageois différents.");
                }
                self.unir(a, b);
                let txt = format!("💘 Tu as uni {} et {} par les liens de l'amour.", self.name(a), self.name(b));
                self.note(pid, txt);
                self.acted = true;
                self.next_night(Some(Phase::Cupidon));
                Ok(())
            }
            ("voyante", Phase::Voyante) if mine(Role::Voyante) && !self.acted => {
                let t = target.ok_or("?")?;
                if t == pid || !self.alive(t) {
                    return err("Choisis un autre villageois en vie.");
                }
                let role = self.p(t).and_then(|p| p.role).unwrap_or(Role::Villageois);
                let txt = format!("🔮 Nuit {} : {} est {}.", self.night, self.name(t), role.nom());
                if let Some(p) = self.pm(pid) {
                    p.known.insert(t);
                    p.notes.push(txt);
                }
                self.acted = true;
                self.hurry(4);
                Ok(())
            }
            ("loup", Phase::Loups) if my_role.is_some_and(Role::loup) => {
                match target {
                    Some(t) if self.alive(t) && !self.is_wolf(t) => {
                        self.wolf_votes.insert(pid, t);
                    }
                    Some(_) => return err("Les loups ne peuvent pas dévorer ce villageois."),
                    None => {
                        self.wolf_votes.remove(&pid);
                    }
                }
                let loups: Vec<u32> = self.alive_ids().into_iter().filter(|&i| self.is_wolf(i)).collect();
                let cibles: HashSet<u32> = loups.iter().filter_map(|l| self.wolf_votes.get(l).copied()).collect();
                if loups.iter().all(|l| self.wolf_votes.contains_key(l)) && cibles.len() == 1 {
                    self.hurry(3);
                }
                Ok(())
            }
            ("espionner", Phase::Loups) if mine(Role::PetiteFille) => {
                self.pf_spying = msg["on"].as_bool().unwrap_or(false);
                if self.pf_spying && !self.pf_rolled {
                    self.pf_rolled = true;
                    if thread_rng().gen_range(0..100) < self.settings.risque_petite_fille {
                        let name = self.name(pid);
                        let loups: Vec<u32> = self.alive_ids().into_iter().filter(|&i| self.is_wolf(i)).collect();
                        for l in loups {
                            if let Some(p) = self.pm(l) {
                                p.known.insert(pid);
                                p.notes.push(format!("👧 Vous avez surpris la Petite Fille qui vous espionnait : c'est {name} !"));
                            }
                        }
                        self.note(pid, "😱 Un loup a croisé ton regard… ils savent qui tu es !".into());
                    }
                }
                Ok(())
            }
            ("guetter", Phase::Loups)
                if self.settings.guetteurs && !my_role.is_some_and(Role::loup) && !mine(Role::PetiteFille) =>
            {
                if !self.guetteurs.insert(pid) {
                    return err("Tu as déjà guetté cette nuit : mieux vaut ne pas tenter le diable.");
                }
                let mut rng = thread_rng();
                let loups: Vec<u32> = self.alive_ids().into_iter().filter(|&i| self.is_wolf(i)).collect();
                let Some(&w) = loups.choose(&mut rng) else {
                    self.note(pid, "🪟 Tu guettes longtemps… la nuit est parfaitement calme.".into());
                    return Ok(());
                };
                // la silhouette passe près d'une maison voisine de celle du loup (les maisons suivent l'ordre des rondins)
                let assis: Vec<u32> = self.players.iter().filter(|p| p.en_jeu()).map(|p| p.id).collect();
                let i = assis.iter().position(|&x| x == w).unwrap_or(0);
                let n = assis.len().max(1);
                let voisin = assis[if rng.gen_bool(0.5) { (i + 1) % n } else { (i + n - 1) % n }];
                let txt = if voisin == pid {
                    format!("🪟 Nuit {} : une silhouette s'est glissée tout près de ta propre maison…", self.night)
                } else {
                    format!("🪟 Nuit {} : tu as aperçu une silhouette se glisser près de la maison de {}.", self.night, self.name(voisin))
                };
                self.note(pid, txt);
                self.send_player(pid, &json!({ "type": "ombre", "pres": voisin }));
                // mais on peut se faire remarquer
                if rng.gen_range(0..100) < 25 {
                    let name = self.name(pid);
                    for l in loups {
                        if let Some(p) = self.pm(l) {
                            p.notes.push(format!("👀 Un rideau a bougé : {name} vous épiait depuis sa fenêtre !"));
                        }
                    }
                    self.note(pid, "😨 La silhouette s'est retournée vers ta fenêtre… elle t'a vu·e.".into());
                }
                Ok(())
            }
            ("sorciere", Phase::Sorciere) if mine(Role::Sorciere) && !self.acted && !self.dummy => {
                let save = msg["save"].as_bool().unwrap_or(false);
                let kill = msg["kill"].as_u64().map(|x| x as u32);
                if save {
                    let v = self.victim.ok_or("Personne n'a été attaqué cette nuit.")?;
                    if !self.potion_vie {
                        return err("Ta potion de vie est déjà utilisée.");
                    }
                    if v == pid && !self.settings.sorciere_se_sauve {
                        return err("Tu ne peux pas te sauver toi-même dans cette partie.");
                    }
                }
                if let Some(k) = kill {
                    if !self.potion_mort {
                        return err("Ta potion de mort est déjà utilisée.");
                    }
                    if !self.alive(k) {
                        return err("Cible invalide.");
                    }
                }
                if save {
                    self.potion_vie = false;
                    self.saved = true;
                    let txt = format!("🧪 Nuit {} : tu as sauvé {}.", self.night, self.name(self.victim.unwrap_or(0)));
                    self.note(pid, txt);
                }
                if let Some(k) = kill {
                    self.potion_mort = false;
                    self.poisoned = Some(k);
                    let txt = format!("☠ Nuit {} : tu as empoisonné {}.", self.night, self.name(k));
                    self.note(pid, txt);
                }
                self.acted = true;
                self.next_night(Some(Phase::Sorciere));
                Ok(())
            }
            ("garde", Phase::Garde) if mine(Role::Garde) && !self.dummy && !self.acted => {
                let t = target.ok_or("?")?;
                if !self.alive(t) || self.dernier_protege == Some(t) {
                    return err("Tu ne peux pas protéger la même personne deux nuits de suite.");
                }
                self.protege = Some(t);
                let txt = format!("🛡 Nuit {} : tu veilles sur {}.", self.night, self.name(t));
                self.note(pid, txt);
                self.acted = true;
                self.next_night(Some(Phase::Garde));
                Ok(())
            }
            ("flute", Phase::JoueurFlute) if mine(Role::JoueurFlute) && !self.dummy && !self.acted => {
                let possibles = self.a_charmer(pid);
                let choix: Vec<u32> = ["a", "b"].iter().filter_map(|k| msg[*k].as_u64().map(|x| x as u32)).collect();
                let voulus = possibles.len().min(2);
                if choix.len() != voulus || choix.iter().any(|c| !possibles.contains(c)) || (voulus == 2 && choix[0] == choix[1]) {
                    return err("Choisis deux joueurs pas encore charmés.");
                }
                self.charmer(pid, &choix);
                self.acted = true;
                self.next_night(Some(Phase::JoueurFlute));
                Ok(())
            }
            ("modele", Phase::EnfantSauvage) if mine(Role::EnfantSauvage) && !self.dummy && !self.acted => {
                let t = target.ok_or("?")?;
                if t == pid || !self.alive(t) {
                    return err("Choisis un autre villageois en vie.");
                }
                self.modele = Some(t);
                let txt = format!("🌿 Ton modèle est {}. S'il meurt, tu deviendras un Loup-Garou.", self.name(t));
                self.note(pid, txt);
                self.acted = true;
                self.next_night(Some(Phase::EnfantSauvage));
                Ok(())
            }
            ("loup_noir", Phase::LoupNoir) if mine(Role::LoupNoir) && !self.dummy && !self.acted => {
                if msg["infect"].as_bool().unwrap_or(false) && self.infection {
                    if let Some(v) = self.victim.take() {
                        let txt = format!("La nuit {}, le Loup Noir mordit {} sans le tuer : la bête s'éveilla en lui·elle.", self.night, self.qui(v));
                        self.conter(txt);
                        self.infection = false;
                        self.infecter(v);
                    }
                }
                self.acted = true;
                self.next_night(Some(Phase::LoupNoir));
                Ok(())
            }
            ("loup_blanc", Phase::LoupBlanc) if mine(Role::LoupBlanc) && !self.dummy && !self.acted => {
                if let Some(t) = target {
                    if t == pid || !self.alive(t) || !self.is_wolf(t) {
                        return err("Choisis un loup de la meute.");
                    }
                    self.lb_victim = Some(t);
                    let txt = format!("🤍 Cette nuit, tu as égorgé {}, un loup de ta meute.", self.name(t));
                    self.note(pid, txt);
                }
                self.acted = true;
                self.next_night(Some(Phase::LoupBlanc));
                Ok(())
            }
            ("role_vu", Phase::Distribution) => {
                if let Some(p) = self.pm(pid) {
                    p.ready = true;
                }
                if self.alive_ids().iter().all(|&i| self.p(i).is_some_and(|p| p.ready)) {
                    self.hurry(2);
                }
                Ok(())
            }
            ("departage", Phase::Departage) if self.captain == Some(pid) => {
                let t = target.ok_or("?")?;
                if !self.tied.contains(&t) {
                    return err("Choisis l'un des villageois à égalité.");
                }
                let txt = format!("🎖 Le Maire {} tranche : {} sera exécuté·e.", self.name(pid), self.name(t));
                self.push_log(txt, "capitaine");
                self.tied.clear();
                self.kill(vec![(t, Cause::Vote)]);
                self.goto(Phase::Verdict, 7.0);
                Ok(())
            }
            ("vote", Phase::Election | Phase::Vote) => {
                match target {
                    Some(t) if self.alive(t) && (t != pid || ph == Phase::Election) => {
                        self.votes.insert(pid, t);
                    }
                    Some(_) => return err("Vote impossible."),
                    None => {
                        self.votes.remove(&pid);
                    }
                }
                let vivants = self.alive_ids();
                if vivants.iter().all(|v| self.votes.contains_key(v)) {
                    self.hurry(5);
                }
                Ok(())
            }
            ("aller", Phase::Debat) => {
                let x = msg["x"].as_f64().unwrap_or(0.0) as f32;
                let y = msg["y"].as_f64().unwrap_or(0.0) as f32;
                if !x.is_finite() || !y.is_finite() {
                    return Ok(());
                }
                let (x, y) = (x.clamp(-2.0, 2.0), y.clamp(-1.6, 1.6));
                // les rondins : un par joueur de la partie, utilisable tant que son propriétaire est en vie
                let siege = msg["siege"].as_u64().map(|i| i as usize).filter(|&i| {
                    let assis: Vec<&Player> = self.players.iter().filter(|p| !p.spectator).collect();
                    assis.get(i).is_some_and(|o| o.alive)
                        && !self.players.iter().any(|p| p.id != pid && p.vivant() && p.siege == Some(i))
                });
                if let Some(p) = self.pm(pid) {
                    p.pos = Some((x, y));
                    p.siege = siege;
                    p.ready = siege.is_some();
                }
                if self.alive_ids().iter().all(|&i| self.p(i).is_some_and(|p| p.ready)) {
                    // le temps que le dernier s'asseye
                    self.hurry(3);
                }
                Ok(())
            }
            _ => Ok(()),
        }
    }

    /// Actions des morts qui ont encore un dernier mot : le Chasseur et le Maire.
    fn dead_action(&mut self, pid: u32, kind: &str, target: Option<u32>) -> R {
        match (kind, self.phase) {
            ("fossoyeur", Phase::Fossoyeur) if self.actor == Some(pid) => {
                let t = target.ok_or("?")?;
                if t == pid || !self.alive(t) {
                    return err("Choisis un villageois en vie.");
                }
                // l'un des deux est un loup, l'autre non : à vous de deviner lequel
                let loup = self.is_wolf(t);
                let autres: Vec<u32> = self.alive_ids().into_iter().filter(|&i| i != t && self.is_wolf(i) != loup).collect();
                let txt = match autres.choose(&mut thread_rng()) {
                    Some(&o) => {
                        let mut duo = [self.name(t), self.name(o)];
                        duo.shuffle(&mut thread_rng());
                        format!("⚰ {} creuse une dernière tombe : entre {} et {}, l'un est un loup, l'autre non.", self.name(pid), duo[0], duo[1])
                    }
                    None => format!("⚰ {} creuse une dernière tombe… mais la terre ne révèle rien.", self.name(pid)),
                };
                self.push_log(txt, "chasseur");
                self.continue_flow();
                Ok(())
            }
            ("chasseur", Phase::Chasseur) | ("succession", Phase::Succession) if self.actor == Some(pid) => {
                let t = target.ok_or("?")?;
                if t == pid || !self.alive(t) {
                    return err("Choisis un villageois en vie.");
                }
                if self.phase == Phase::Chasseur {
                    let txt = format!("🏹 Dans un dernier souffle, {} tire sur {} !", self.name(pid), self.name(t));
                    self.push_log(txt, "chasseur");
                    self.kill(vec![(t, Cause::Chasseur)]);
                } else {
                    self.captain = Some(t);
                    let txt = format!("🎖 {} transmet le titre de Maire à {}.", self.name(pid), self.name(t));
                    self.push_log(txt, "capitaine");
                }
                self.continue_flow();
                Ok(())
            }
            _ => Ok(()),
        }
    }

    fn chat(&mut self, pid: u32, ch: &str, text: &str) -> R {
        let text: String = text.trim().chars().take(300).collect();
        if text.is_empty() {
            return Ok(());
        }
        let Some(me) = self.p(pid) else { return Ok(()) };
        let ph = self.phase;
        let libre = matches!(ph, Phase::Lobby | Phase::Fin);
        let (ch, ok): (&'static str, bool) = match ch {
            "village" => ("village", libre || (me.spectator && me.host) || (me.vivant() && !ph.de_nuit())),
            "loups" => ("loups", !libre && me.vivant() && me.role.is_some_and(Role::loup) && ph.de_nuit()),
            "morts" => ("morts", !libre && (!me.alive || me.spectator)),
            "chuchote" => ("chuchote", ph == Phase::Debat && me.vivant()),
            _ => return Ok(()),
        };
        if !ok {
            return err(match ch {
                "village" if ph.de_nuit() => "Chut… c'est la nuit, le village dort.",
                "chuchote" => "On ne chuchote que pendant le débat.",
                _ => "Tu ne peux pas parler ici.",
            });
        }
        let to = if ch == "chuchote" {
            let proches = self.a_portee(pid);
            if proches.is_empty() {
                return err("Personne n'est assez près pour t'entendre : approche-toi de quelqu'un.");
            }
            // tout le village voit qu'ils font des messes basses, sans entendre ce qu'ils disent
            let mut ids = vec![pid];
            ids.extend(&proches);
            let v = json!({ "type": "chuchotement", "ids": ids }).to_string();
            for c in self.conns.values() {
                let _ = c.tx.send(v.clone());
            }
            Some(ids)
        } else {
            None
        };
        let msg = ChatMsg { ch, from: Some(pid), name: me.name.clone(), text: text.clone(), to };
        self.diffuse(msg);
        if ch == "loups" && ph == Phase::Loups && self.pf_spying {
            self.diffuse(ChatMsg { ch: "espion", from: None, name: "Un loup".into(), text, to: None });
        }
        Ok(())
    }

    /// Où se tient un joueur pendant le débat (en rayons du cercle, depuis le puits).
    fn position(&self, id: u32) -> Option<(f32, f32)> {
        let assis: Vec<&Player> = self.players.iter().filter(|p| !p.spectator).collect();
        let i = assis.iter().position(|p| p.id == id)?;
        if let Some(pos) = assis[i].pos {
            return Some(pos);
        }
        // pas encore bougé : debout devant son rondin (comme le dessine le client)
        let n = assis.len().max(1) as f32;
        let a = std::f32::consts::FRAC_PI_2
            + (i as f32 / n) * std::f32::consts::TAU
            + if assis.len() % 2 == 0 { std::f32::consts::PI / n } else { 0.0 };
        Some((a.cos() * 0.8, a.sin() * 0.8))
    }

    /// Les vivants assez proches pour entendre un chuchotement.
    fn a_portee(&self, pid: u32) -> Vec<u32> {
        const PORTEE: f32 = 0.42;
        let Some((x, y)) = self.position(pid) else { return vec![] };
        self.alive_ids()
            .into_iter()
            .filter(|&i| i != pid)
            .filter(|&i| self.position(i).is_some_and(|(a, b)| ((a - x).powi(2) + ((b - y) * 1.3).powi(2)).sqrt() <= PORTEE))
            .collect()
    }

    fn diffuse(&mut self, msg: ChatMsg) {
        let v = json!({ "type": "chat", "msg": &msg });
        let s = v.to_string();
        for c in self.conns.values() {
            if self.can_read(c.player.and_then(|id| self.p(id)), &msg) {
                let _ = c.tx.send(s.clone());
            }
        }
        self.chat.push(msg);
        if self.chat.len() > 400 {
            self.chat.drain(..100);
        }
    }

    fn can_read(&self, viewer: Option<&Player>, msg: &ChatMsg) -> bool {
        let ch = msg.ch;
        let Some(v) = viewer else { return ch == "village" };
        match ch {
            "village" => true,
            "chuchote" => msg.to.as_ref().is_some_and(|t| t.contains(&v.id)) || (v.spectator && v.host),
            "loups" => (v.en_jeu() && v.role.is_some_and(Role::loup)) || self.omniscient(v),
            "morts" => !v.alive || v.spectator,
            "espion" => v.en_jeu() && v.est(Role::PetiteFille),
            _ => false,
        }
    }

    // ------------------------------------------------------------ déroulement

    fn start(&mut self) -> R {
        if self.phase != Phase::Lobby {
            return err("La partie est déjà lancée.");
        }
        let hote_joue = self.settings.hote_joue;
        for p in self.players.iter_mut() {
            p.spectator = p.host && !hote_joue;
        }
        let ids: Vec<u32> = self.players.iter().filter(|p| !p.spectator).map(|p| p.id).collect();
        let mut deck = self.settings.deck(ids.len())?;
        deck.shuffle(&mut thread_rng());
        for (i, id) in ids.iter().enumerate() {
            let role = deck[i];
            if let Some(p) = self.pm(*id) {
                p.role = Some(role);
                p.alive = true;
                p.lover = None;
                p.ready = false;
                p.known.clear();
                p.notes = vec![format!("🎴 Ta carte : {}.", role.nom())];
                p.epitaphe = None;
                p.pos = None;
                p.siege = None;
            }
        }
        self.chronique.clear();
        self.urne.clear();
        self.guetteurs.clear();
        let loups: Vec<String> = ids
            .iter()
            .enumerate()
            .filter(|(i, _)| deck[*i].loup())
            .map(|(_, &id)| self.name(id))
            .collect();
        let meute = match loups.len() {
            0 => "Aucun loup ne s'y cachait… du moins le croyait-on.".to_string(),
            1 => format!("Parmi eux se cachait un loup : {}.", loups[0]),
            _ => format!("Parmi eux se cachaient des loups : {}.", joindre(&loups)),
        };
        self.conter(format!("Il était une fois, à Winton, {} villageois réunis autour du puits. {meute}", ids.len()));
        self.extra = deck[ids.len()..].to_vec();
        self.potion_vie = true;
        self.potion_mort = true;
        self.modele = None;
        self.infection = true;
        self.charmes.clear();
        self.ange_gagne = None;
        self.protege = None;
        self.dernier_protege = None;
        self.captain = None;
        self.interruptions.clear();
        self.actor = None;
        self.night = 0;
        self.day = 0;
        self.winners = None;
        self.log.clear();
        self.chat.clear();
        self.chat_epoch += 1;
        self.push_log(format!("🎴 Les cartes sont distribuées à {} villageois. Que la nuit commence…", ids.len()), "info");
        self.goto(Phase::Distribution, 40.0);
        Ok(())
    }

    fn back_to_lobby(&mut self) {
        for p in self.players.iter_mut() {
            p.role = None;
            p.alive = true;
            p.lover = None;
            p.spectator = false;
            p.ready = false;
            p.known.clear();
            p.notes.clear();
            p.epitaphe = None;
        }
        self.phase = Phase::Lobby;
        self.deadline = None;
        self.captain = None;
        self.winners = None;
        self.log.clear();
        self.chat.clear();
        self.chat_epoch += 1;
        self.push_log("🔥 Retour sur la place du village. L'hôte prépare la prochaine partie.".into(), "info");
    }

    fn start_night(&mut self) {
        self.night += 1;
        for p in self.players.iter_mut() {
            p.pos = None;
            p.siege = None;
        }
        self.victim = None;
        self.saved = false;
        self.poisoned = None;
        self.pf_spying = false;
        self.pf_rolled = false;
        self.tied.clear();
        self.lb_victim = None;
        self.guetteurs.clear();
        self.dernier_protege = self.protege.take();
        self.wolf_votes.clear();
        self.votes.clear();
        self.push_log(format!("🌙 Nuit {} — le village s'endort.", self.night), "nuit");
        self.next_night(None);
    }

    fn next_night(&mut self, from: Option<Phase>) {
        let start = match from {
            None => 0,
            Some(p) => NUIT.iter().position(|x| *x == p).map_or(NUIT.len(), |i| i + 1),
        };
        let first = self.night == 1;
        for &step in &NUIT[start..] {
            let (present, real) = match step {
                Phase::Voleur => (first && self.in_deck(Role::Voleur), self.holder(Role::Voleur).is_some()),
                Phase::Cupidon => (first && self.in_deck(Role::Cupidon), self.holder(Role::Cupidon).is_some()),
                Phase::Amoureux => (first && self.in_deck(Role::Cupidon), self.players.iter().any(|p| p.lover.is_some())),
                Phase::EnfantSauvage => (first && self.in_deck(Role::EnfantSauvage), self.holder(Role::EnfantSauvage).is_some()),
                Phase::LoupNoir => (
                    self.in_deck(Role::LoupNoir),
                    self.holder(Role::LoupNoir).is_some() && self.infection && self.victim.is_some(),
                ),
                Phase::JoueurFlute => (
                    self.in_deck(Role::JoueurFlute),
                    self.holder(Role::JoueurFlute).is_some_and(|f| !self.a_charmer(f).is_empty()),
                ),
                Phase::Garde => (self.in_deck(Role::Garde), self.holder(Role::Garde).is_some()),
                Phase::Voyante => (self.in_deck(Role::Voyante), self.holder(Role::Voyante).is_some()),
                Phase::Loups => (true, true),
                // une nuit sur deux
                Phase::LoupBlanc => (self.in_deck(Role::LoupBlanc) && self.night % 2 == 0, self.holder(Role::LoupBlanc).is_some()),
                Phase::Sorciere => (
                    self.in_deck(Role::Sorciere),
                    self.holder(Role::Sorciere).is_some() && (self.potion_vie || self.potion_mort),
                ),
                _ => (false, false),
            };
            if !present {
                continue;
            }
            let secs = if !real {
                thread_rng().gen_range(6.0..11.0)
            } else if step == Phase::Amoureux {
                8.0
            } else {
                self.settings.duree_nuit as f32
            };
            self.dummy = !real;
            self.goto(step, secs);
            if step == Phase::Amoureux && real {
                let couples: Vec<(u32, u32)> =
                    self.players.iter().filter_map(|p| p.lover.map(|l| (p.id, l))).collect();
                for (a, b) in couples {
                    let role = self.p(b).and_then(|p| p.role).unwrap_or(Role::Villageois);
                    let txt = format!(
                        "💘 Tu es amoureux·se de {} ({}). Si l'un de vous meurt, l'autre meurt de chagrin.",
                        self.name(b),
                        role.nom()
                    );
                    if let Some(p) = self.pm(a) {
                        p.known.insert(b);
                        p.notes.push(txt);
                    }
                }
            }
            return;
        }
        self.dawn();
    }

    fn unir(&mut self, a: u32, b: u32) {
        let txt = format!("La flèche de Cupidon unit {} et {} pour la vie… et pour la mort.", self.qui(a), self.qui(b));
        self.conter(txt);
        if let Some(p) = self.pm(a) {
            p.lover = Some(b);
        }
        if let Some(p) = self.pm(b) {
            p.lover = Some(a);
        }
    }

    fn resolve_wolves(&mut self) {
        let mut count: HashMap<u32, u32> = HashMap::new();
        for (&w, &t) in &self.wolf_votes {
            if self.alive(w) && self.is_wolf(w) && self.alive(t) {
                *count.entry(t).or_default() += 1;
            }
        }
        let max = count.values().copied().max().unwrap_or(0);
        let top: Vec<u32> = count.iter().filter(|(_, &c)| c == max && max > 0).map(|(&t, _)| t).collect();
        self.victim = top.choose(&mut thread_rng()).copied();
        // le Garde veille : les loups repartent bredouilles
        if let Some(v) = self.victim.filter(|&v| Some(v) == self.protege) {
            let txt = format!("La nuit {}, les loups rôdèrent autour de {}, mais le Garde veillait : ils repartirent bredouilles.", self.night, self.qui(v));
            self.conter(txt);
            self.victim = None;
        }
    }

    fn dawn(&mut self) {
        self.day += 1;
        let mut deaths: Vec<(u32, Cause)> = Vec::new();
        if let Some(v) = self.victim {
            if !self.saved {
                deaths.push((v, Cause::Nuit));
            }
        }
        for p in [self.poisoned, self.lb_victim].into_iter().flatten() {
            if !deaths.iter().any(|d| d.0 == p) {
                deaths.push((p, Cause::Nuit));
            }
        }
        deaths.shuffle(&mut thread_rng());
        // le récit, lui, sait tout
        let n = self.night;
        match self.victim {
            Some(v) if self.saved => {
                let txt = format!("La nuit {n}, les loups attaquèrent {}, mais la Sorcière le·la ramena à la vie.", self.qui(v));
                self.conter(txt);
            }
            Some(v) => {
                let txt = format!("La nuit {n}, les loups dévorèrent {}.", self.qui(v));
                self.conter(txt);
            }
            None => {}
        }
        if let Some(p) = self.poisoned {
            let txt = format!("La nuit {n}, la Sorcière versa son poison dans le bol de {}.", self.qui(p));
            self.conter(txt);
        }
        if let Some(l) = self.lb_victim {
            let txt = format!("La nuit {n}, le Loup Blanc égorgea {}, un loup de sa propre meute.", self.qui(l));
            self.conter(txt);
        }
        self.push_log(format!("☀ Jour {} — le village se réveille.", self.day), "jour");
        if deaths.is_empty() {
            self.push_log("✨ Miracle : personne n'est mort cette nuit.".into(), "info");
        }
        self.ensuite = Ensuite::Jour;
        self.kill(deaths);
        self.goto(Phase::Aube, 8.0);
    }

    fn kill(&mut self, list: Vec<(u32, Cause)>) {
        let reveal = self.settings.reveler_roles;
        let mut queue: VecDeque<(u32, Cause)> = list.into();
        let (jour, nuit) = (self.day, self.night);
        while let Some((id, cause)) = queue.pop_front() {
            let Some(p) = self.pm(id) else { continue };
            if !p.alive || !p.en_jeu() {
                continue;
            }
            p.alive = false;
            p.epitaphe = Some(match cause {
                Cause::Nuit => format!("Mort·e la nuit {nuit}"),
                Cause::Vote => format!("Exécuté·e au jour {jour}"),
                Cause::Chasseur => "Abattu·e par le Chasseur".into(),
                Cause::Chagrin => "Mort·e de chagrin".into(),
            });
            let (role, lover, name) = (p.role.unwrap_or(Role::Villageois), p.lover, p.name.clone());
            let qui = format!("{name} ({})", role.nom());
            match cause {
                Cause::Nuit => {} // raconté à l'aube, avec le coupable
                Cause::Vote => self.conter(format!("Au jour {jour}, le village exécuta {qui}.")),
                Cause::Chasseur => self.conter(format!("Dans un dernier souffle, le Chasseur décocha sa flèche : {qui} s'effondra.")),
                Cause::Chagrin => self.conter(format!("{qui}, inconsolable, mourut de chagrin.")),
            }
            let mut txt = match cause {
                Cause::Nuit => format!("💀 {name} a été retrouvé·e sans vie"),
                Cause::Vote => format!("⚖ Le village a exécuté {name}"),
                Cause::Chasseur => format!("💀 {name} s'effondre, touché·e par la flèche du Chasseur"),
                Cause::Chagrin => format!("💔 {name}, fou·folle de chagrin, rejoint son amour dans la mort"),
            };
            txt += &if reveal { format!(" — c'était : {}.", role.nom()) } else { ".".into() };
            self.push_log(txt, "mort");
            if role == Role::Chasseur {
                self.interruptions.push_back(Interruption::Chasseur(id));
            }
            if role == Role::Ange && matches!(cause, Cause::Vote) && self.day == 1 {
                self.ange_gagne = Some(id);
            }
            if role == Role::Fossoyeur {
                self.interruptions.push_back(Interruption::Fossoyeur(id));
            }
            if self.modele == Some(id) {
                self.modele = None;
                if let Some(e) = self.holder(Role::EnfantSauvage) {
                    if let Some(p) = self.pm(e) {
                        p.role = Some(Role::LoupGarou);
                        p.notes.push(format!("🐺 Ton modèle {name} est mort : la bête en toi se réveille. Tu es désormais un Loup-Garou !"));
                    }
                    let txt = format!("🌿 {} — l'Enfant Sauvage — a perdu son modèle et rejoint la meute.", self.name(e));
                    self.notes_meute(e, txt);
                }
            }
            if self.captain == Some(id) {
                self.interruptions.push_back(Interruption::Succession(id));
            }
            if let Some(l) = lover {
                if self.alive(l) {
                    queue.push_back((l, Cause::Chagrin));
                }
            }
        }
    }

    /// Traite les derniers mots (Chasseur, Maire), vérifie la victoire, puis enchaîne.
    fn continue_flow(&mut self) {
        let personne = self.alive_ids().is_empty();
        while let Some(i) = self.interruptions.pop_front() {
            if personne {
                break;
            }
            match i {
                Interruption::Chasseur(id) => {
                    self.actor = Some(id);
                    self.goto(Phase::Chasseur, self.settings.duree_nuit.max(25) as f32);
                    return;
                }
                Interruption::Fossoyeur(id) => {
                    self.actor = Some(id);
                    self.goto(Phase::Fossoyeur, self.settings.duree_nuit.max(25) as f32);
                    return;
                }
                Interruption::Succession(id) if self.captain == Some(id) => {
                    self.actor = Some(id);
                    self.goto(Phase::Succession, 30.0);
                    return;
                }
                _ => {}
            }
        }
        self.interruptions.clear();
        self.actor = None;
        if let Some(w) = self.check_win() {
            self.finish(w);
            return;
        }
        match self.ensuite {
            Ensuite::Jour => {
                if self.settings.capitaine && !self.captain.is_some_and(|c| self.alive(c)) {
                    self.votes.clear();
                    self.push_log("🎖 Le village doit élire son Maire (sa voix compte double).".into(), "capitaine");
                    self.goto(Phase::Election, self.settings.duree_vote as f32);
                } else {
                    self.start_debate();
                }
            }
            Ensuite::Nuit => self.start_night(),
        }
    }

    fn start_debate(&mut self) {
        if !self.settings.conseil {
            // l'hôte a choisi de passer directement au vote
            self.start_vote();
            return;
        }
        // tout le monde se lève : chacun peut se promener, puis revenir s'asseoir sur un rondin
        for p in self.players.iter_mut() {
            p.ready = false;
            p.siege = None;
            p.pos = None;
        }
        self.goto(Phase::Debat, self.settings.duree_debat as f32);
    }

    fn start_vote(&mut self) {
        self.votes.clear();
        self.goto(Phase::Vote, self.settings.duree_vote as f32);
    }

    /// Le vote est clos (et dépouillé s'il était secret) : exécution, égalité ou rien.
    fn resoudre_vote(&mut self) {
        self.urne.clear();
        let top = self.tally(true);
        self.ensuite = Ensuite::Nuit;
        match top.as_slice() {
            [] => self.push_log("🤷 Personne n'a voté : le village rentre se coucher sans exécution.".into(), "info"),
            [t] => self.kill(vec![(*t, Cause::Vote)]),
            _ => {
                let noms: Vec<String> = top.iter().map(|&t| self.name(t)).collect();
                if let Some(b) = self.holder(Role::BoucEmissaire) {
                    let txt = format!("⚖ Égalité entre {} : c'est le Bouc Émissaire, {}, qui paie pour tout le monde.", noms.join(", "), self.name(b));
                    self.push_log(txt, "info");
                    self.kill(vec![(b, Cause::Vote)]);
                    self.goto(Phase::Verdict, 7.0);
                    return;
                }
                match self.captain.filter(|&c| self.alive(c)) {
                    Some(c) => {
                        let txt = format!("⚖ Égalité entre {} : le Maire {} a le dernier mot.", noms.join(", "), self.name(c));
                        self.push_log(txt, "capitaine");
                        self.tied = top;
                        self.goto(Phase::Departage, 30.0);
                        return;
                    }
                    None => self.push_log(format!("⚖ Égalité entre {} : personne n'est exécuté.", noms.join(", ")), "info"),
                }
            }
        }
        self.goto(Phase::Verdict, 7.0);
    }

    fn tally(&self, weighted: bool) -> Vec<u32> {
        let mut count: HashMap<u32, u32> = HashMap::new();
        for (&v, &t) in &self.votes {
            if self.alive(v) && self.alive(t) {
                *count.entry(t).or_default() += if weighted && self.captain == Some(v) { 2 } else { 1 };
            }
        }
        let max = count.values().copied().max().unwrap_or(0);
        count.into_iter().filter(|&(_, c)| c == max && max > 0).map(|(t, _)| t).collect()
    }

    fn check_win(&self) -> Option<(String, Vec<u32>)> {
        let alive: Vec<&Player> = self.players.iter().filter(|p| p.vivant()).collect();
        let joueurs = |f: &dyn Fn(&Player) -> bool| -> Vec<u32> {
            self.players.iter().filter(|p| p.en_jeu() && f(p)).map(|p| p.id).collect()
        };
        if alive.is_empty() {
            return Some(("personne".into(), vec![]));
        }
        if let Some(a) = self.ange_gagne {
            return Some(("ange".into(), vec![a]));
        }
        if let Some(f) = alive.iter().find(|p| p.est(Role::JoueurFlute)) {
            if alive.iter().all(|p| p.id == f.id || self.charmes.contains(&p.id)) {
                return Some(("flute".into(), vec![f.id]));
            }
        }
        if alive.len() == 2 && alive[0].lover == Some(alive[1].id) {
            let (a, b) = (alive[0], alive[1]);
            if a.role.is_some_and(Role::loup) != b.role.is_some_and(Role::loup) {
                return Some(("amoureux".into(), vec![a.id, b.id]));
            }
        }
        if alive.len() == 1 && alive[0].est(Role::LoupBlanc) {
            return Some(("loup_blanc".into(), vec![alive[0].id]));
        }
        let loups = alive.iter().filter(|p| p.role.is_some_and(Role::loup)).count();
        let blanc = alive.iter().any(|p| p.est(Role::LoupBlanc));
        let flute = alive.iter().any(|p| p.est(Role::JoueurFlute));
        if loups == 0 && !flute {
            return Some(("village".into(), joueurs(&|p| !p.role.is_some_and(|r| r.loup() || r.solitaire()))));
        }
        // tant que le Loup Blanc vit, la meute n'a pas gagné : il doit finir seul
        if loups == alive.len() && !blanc {
            return Some(("loups".into(), joueurs(&|p| p.role.is_some_and(Role::meute))));
        }
        None
    }

    fn finish(&mut self, (camp, ids): (String, Vec<u32>)) {
        let txt = match camp.as_str() {
            "village" => "🏆 Les villageois ont chassé tous les loups. Le village est sauvé !",
            "loups" => "🐺 Les Loups-Garous ont dévoré tout le village…",
            "amoureux" => "💘 Les amoureux, seuls survivants, s'enfuient main dans la main !",
            "ange" => "😇 L'Ange a été exécuté au premier vote : il rejoint le ciel… et gagne seul !",
            "flute" => "🎶 Tout le village est sous le charme du Joueur de Flûte : il gagne seul !",
            "loup_blanc" => "🤍 Le Loup Blanc a trahi sa meute : seul survivant, il hurle à la lune…",
            _ => "🕯 Il ne reste plus personne à Winton…",
        };
        self.push_log(txt.into(), "fin");
        let fin = match camp.as_str() {
            "village" => "Le dernier loup tombé, Winton put enfin dormir en paix.".to_string(),
            "loups" => "Au matin, il ne restait que des loups : Winton n'était plus qu'un repaire.".to_string(),
            "amoureux" => "Seuls survivants, les amoureux quittèrent Winton main dans la main.".to_string(),
            "ange" => "Exécuté dès le premier jour, l'Ange monta au ciel en riant : c'était tout ce qu'il voulait.".to_string(),
            "flute" => "Envoûté jusqu'au dernier, le village suivit le Joueur de Flûte hors des murs, pour ne jamais revenir.".to_string(),
            "loup_blanc" => "Seul au milieu des ruines, le Loup Blanc hurla à la lune : il avait trahi tout le monde.".to_string(),
            _ => "Il ne resta personne pour raconter cette histoire… sauf ce parchemin.".to_string(),
        };
        let duree = if self.day > 1 { format!("Au bout de {} jours, ", self.day) } else { String::new() };
        self.conter(format!("{duree}{}", if duree.is_empty() { fin } else { lower_first(&fin) }));
        self.winners = Some((camp, ids));
        self.phase = Phase::Fin;
        self.deadline = None;
    }

    /// Appelé chaque demi-seconde : fin des minuteries, départ des joueurs déconnectés.
    pub fn tick(&mut self) -> bool {
        let mut changed = false;
        // tout le monde est parti depuis un moment : on range la partie
        let abandon = |p: &Player| p.parti_depuis.is_some_and(|t| t.elapsed() > Duration::from_secs(45));
        if self.phase != Phase::Lobby && !self.players.is_empty() && self.players.iter().all(abandon) {
            self.back_to_lobby();
        }
        if self.phase == Phase::Lobby {
            let avant = self.players.len();
            self.players.retain(|p| p.parti_depuis.is_none_or(|t| t.elapsed() < Duration::from_secs(45)));
            changed = avant != self.players.len();
        }
        if self.deadline.is_some_and(|d| Instant::now() >= d) {
            self.deadline = None;
            self.timeout();
            changed = true;
        }
        changed
    }

    fn timeout(&mut self) {
        let mut rng = thread_rng();
        match self.phase {
            Phase::Distribution => self.start_night(),
            Phase::Voleur => {
                if !self.dummy && !self.acted && self.extra.iter().all(|r| r.loup()) {
                    if let Some(pid) = self.holder(Role::Voleur) {
                        if let Some(p) = self.pm(pid) {
                            p.role = Some(Role::LoupGarou);
                            p.notes.push("🃏 Temps écoulé : tu prends une carte Loup-Garou.".into());
                        }
                        self.extra[0] = Role::Voleur;
                    }
                }
                self.next_night(Some(Phase::Voleur));
            }
            Phase::Cupidon => {
                if !self.dummy && !self.acted {
                    let mut ids = self.alive_ids();
                    ids.shuffle(&mut rng);
                    if ids.len() >= 2 {
                        self.unir(ids[0], ids[1]);
                        if let Some(c) = self.holder(Role::Cupidon) {
                            let txt = format!("💘 Temps écoulé : la flèche est partie seule et a uni {} et {}.", self.name(ids[0]), self.name(ids[1]));
                            self.note(c, txt);
                        }
                    }
                }
                self.next_night(Some(Phase::Cupidon));
            }
            Phase::Amoureux | Phase::Voyante | Phase::Sorciere | Phase::LoupBlanc | Phase::LoupNoir | Phase::Garde => self.next_night(Some(self.phase)),
            Phase::JoueurFlute => {
                if !self.dummy && !self.acted {
                    if let Some(f) = self.holder(Role::JoueurFlute) {
                        let mut possibles = self.a_charmer(f);
                        possibles.shuffle(&mut rng);
                        possibles.truncate(2);
                        self.charmer(f, &possibles);
                    }
                }
                self.next_night(Some(Phase::JoueurFlute));
            }
            Phase::EnfantSauvage => {
                if !self.dummy && !self.acted {
                    if let Some(e) = self.holder(Role::EnfantSauvage) {
                        let choix: Vec<u32> = self.alive_ids().into_iter().filter(|&i| i != e).collect();
                        if let Some(&t) = choix.choose(&mut rng) {
                            self.modele = Some(t);
                            let txt = format!("🌿 Temps écoulé : le destin t'a donné {} pour modèle. S'il meurt, tu deviendras un Loup-Garou.", self.name(t));
                            self.note(e, txt);
                        }
                    }
                }
                self.next_night(Some(Phase::EnfantSauvage));
            }
            Phase::Fossoyeur => {
                let txt = format!("⚰ {} emporte ses secrets dans la tombe.", self.name(self.actor.unwrap_or(0)));
                self.push_log(txt, "chasseur");
                self.continue_flow();
            }
            Phase::Loups => {
                self.resolve_wolves();
                self.next_night(Some(Phase::Loups));
            }
            Phase::Aube => self.continue_flow(),
            Phase::Chasseur => {
                let txt = format!("🏹 {} n'a pas eu la force de tirer.", self.name(self.actor.unwrap_or(0)));
                self.push_log(txt, "chasseur");
                self.continue_flow();
            }
            Phase::Succession => {
                if let Some(&t) = self.alive_ids().choose(&mut rng) {
                    self.captain = Some(t);
                    let txt = format!("🎖 Le titre de Maire revient à {}.", self.name(t));
                    self.push_log(txt, "capitaine");
                }
                self.continue_flow();
            }
            Phase::Election => {
                let top = self.tally(false);
                let pool = if top.is_empty() { self.alive_ids() } else { top };
                if let Some(&c) = pool.choose(&mut rng) {
                    self.captain = Some(c);
                    let txt = format!("🎖 {} est élu·e Maire du village !", self.name(c));
                    self.push_log(txt, "capitaine");
                    let txt = format!("Au jour {}, le village remit l'écharpe de Maire à {}.", self.day, self.qui(c));
                    self.conter(txt);
                }
                self.start_debate();
            }
            Phase::Debat => self.start_vote(),
            Phase::Vote if self.settings.vote_secret => {
                // on ouvre l'urne : les bulletins sont lus un par un, dans le désordre
                self.urne = self.votes.iter().filter(|&(&v, &t)| self.alive(v) && self.alive(t)).map(|(&v, &t)| (v, t)).collect();
                self.urne.shuffle(&mut rng);
                if self.urne.is_empty() {
                    self.resoudre_vote();
                } else {
                    let secs = DEPOUILLEMENT_DEBUT + DEPOUILLEMENT_PAS * self.urne.len() as f32 + 2.5;
                    self.goto(Phase::Depouillement, secs);
                }
            }
            Phase::Vote | Phase::Depouillement => self.resoudre_vote(),
            Phase::Departage => {
                // temps écoulé : le vote du Maire compte comme son choix, s'il a voté pour l'un d'eux
                let choix = self.captain.and_then(|c| self.votes.get(&c).copied()).filter(|t| self.tied.contains(t) && self.alive(*t));
                let tied = std::mem::take(&mut self.tied);
                match choix {
                    Some(t) => {
                        let txt = format!("🎖 Le Maire n'a rien ajouté : son vote tranche, {} sera exécuté·e.", self.name(t));
                        self.push_log(txt, "capitaine");
                        self.kill(vec![(t, Cause::Vote)]);
                    }
                    None if tied.is_empty() => {}
                    None => self.push_log("🎖 Le Maire n'a pas tranché : personne n'est exécuté.".into(), "info"),
                }
                self.goto(Phase::Verdict, 7.0);
            }
            Phase::Verdict => self.continue_flow(),
            Phase::Lobby | Phase::Fin => {}
        }
    }

    // ------------------------------------------------------------ ce que voit chaque joueur

    fn sees_role(&self, v: Option<&Player>, t: &Player) -> bool {
        if self.phase == Phase::Fin {
            return true;
        }
        let Some(v) = v else { return false };
        v.id == t.id
            || self.omniscient(v)
            || (!t.alive && t.en_jeu() && self.settings.reveler_roles)
            || v.known.contains(&t.id)
            || (v.en_jeu() && t.en_jeu() && v.role.is_some_and(Role::loup) && t.role.is_some_and(Role::loup))
    }

    /// La meute ignore qui est le Loup Blanc : pour un loup, il passe pour un Loup-Garou.
    fn role_vu_par(&self, v: Option<&Player>, t: &Player) -> Option<Role> {
        let cache = t.est(Role::LoupBlanc)
            && t.alive
            && self.phase != Phase::Fin
            && v.is_some_and(|v| v.id != t.id && !self.omniscient(v) && v.role.is_some_and(Role::loup));
        if cache { Some(Role::LoupGarou) } else { t.role }
    }

    fn sees_lover(&self, v: Option<&Player>, t: &Player) -> bool {
        if self.phase == Phase::Fin {
            return true;
        }
        let Some(v) = v else { return false };
        v.id == t.id || v.lover == Some(t.id) || self.omniscient(v) || (self.phase != Phase::Cupidon && v.est(Role::Cupidon) && v.en_jeu())
    }

    fn view(&self, viewer: Option<u32>) -> Value {
        let v = viewer.and_then(|id| self.p(id));
        let players: Vec<Value> = self
            .players
            .iter()
            .map(|p| {
                json!({
                    "id": p.id,
                    "name": p.name,
                    "avatar": p.avatar,
                    "host": p.host,
                    "spectator": p.spectator,
                    "connected": self.connected(p.id),
                    "alive": p.alive,
                    "role": if self.sees_role(v, p) { self.role_vu_par(v, p) } else { None },
                    "lover": if self.sees_lover(v, p) { p.lover } else { None },
                    "ready": self.phase == Phase::Debat && p.ready,
                    "pos": p.pos.map(|(x, y)| [x, y]),
                    "siege": p.siege,
                    "epitaphe": if p.en_jeu() && !p.alive { p.epitaphe.clone() } else { None },
                })
            })
            .collect();
        let remaining = self.deadline.map(|d| d.saturating_duration_since(Instant::now()).as_millis() as u64);
        // vote secret : chacun ne voit que son bulletin jusqu'au dépouillement
        let secret = self.phase == Phase::Vote && self.settings.vote_secret && !v.is_some_and(|v| self.omniscient(v));
        let votes: Vec<(u32, u32)> = if matches!(self.phase, Phase::Election | Phase::Vote | Phase::Departage) {
            self.votes.iter().filter(|(&a, _)| !secret || Some(a) == viewer).map(|(&a, &b)| (a, b)).collect()
        } else {
            vec![]
        };
        let urne = (self.phase == Phase::Depouillement)
            .then(|| json!({ "bulletins": self.urne, "debut": DEPOUILLEMENT_DEBUT, "pas": DEPOUILLEMENT_PAS }));
        let me = v.map(|p| {
            json!({
                "id": p.id, "host": p.host, "role": p.role, "alive": p.alive,
                "spectator": p.spectator, "notes": p.notes, "lover": p.lover,
                "omniscient": self.omniscient(p),
            })
        });
        let links = v.filter(|p| p.host).map(|_| json!({ "lan": self.liens, "tunnel": self.tunnel }));
        let log_start = self.log.len().saturating_sub(80);
        json!({
            "type": "state",
            "me": me,
            "phase": self.phase,
            "remaining": remaining,
            "night": self.night,
            "day": self.day,
            "players": players,
            "settings": self.settings,
            "captain": self.captain,
            "actor": self.actor,
            "votes": votes,
            "nb_votes": self.votes.len(),
            "urne": urne,
            "chronique": if self.phase == Phase::Fin { Some(&self.chronique) } else { None },
            "log": &self.log[log_start..],
            "action": self.action_for(v),
            "winners": self.winners.as_ref().map(|(c, ids)| json!({ "camp": c, "ids": ids })),
            "links": links,
            "chat_epoch": self.chat_epoch,
        })
    }

    /// Ce que le joueur peut faire maintenant (uniquement à lui).
    fn action_for(&self, v: Option<&Player>) -> Value {
        let Some(me) = v else { return Value::Null };
        let others = |f: &dyn Fn(&Player) -> bool| -> Vec<u32> {
            self.players.iter().filter(|p| p.vivant() && f(p)).map(|p| p.id).collect()
        };
        if self.actor == Some(me.id) && matches!(self.phase, Phase::Chasseur | Phase::Succession | Phase::Fossoyeur) {
            let kind = match self.phase {
                Phase::Chasseur => "chasseur",
                Phase::Fossoyeur => "fossoyeur",
                _ => "succession",
            };
            return json!({ "kind": kind, "targets": others(&|p| p.id != me.id) });
        }
        if !me.vivant() {
            return Value::Null;
        }
        let role = me.role.unwrap_or(Role::Villageois);
        match self.phase {
            Phase::Voleur if role == Role::Voleur && !self.dummy && !self.acted => json!({
                "kind": "voleur", "cards": self.extra, "forced": self.extra.iter().all(|r| r.loup()),
            }),
            Phase::Cupidon if role == Role::Cupidon && !self.dummy && !self.acted => {
                json!({ "kind": "cupidon", "targets": others(&|_| true) })
            }
            Phase::Voyante if role == Role::Voyante && !self.dummy => json!({
                "kind": "voyante", "done": self.acted, "targets": others(&|p| p.id != me.id),
            }),
            Phase::Loups if role.loup() => json!({
                "kind": "loups",
                "targets": others(&|p| !p.role.is_some_and(Role::loup)),
                "votes": self.wolf_votes.iter().map(|(&a, &b)| (a, b)).collect::<Vec<_>>(),
            }),
            Phase::Loups if role == Role::PetiteFille => json!({
                "kind": "petite_fille",
                "spying": self.pf_spying,
                "cibles": if self.pf_spying { self.wolf_votes.values().copied().collect::<Vec<_>>() } else { vec![] },
            }),
            Phase::Loups if self.settings.guetteurs => json!({ "kind": "guetter", "done": self.guetteurs.contains(&me.id) }),
            Phase::EnfantSauvage if role == Role::EnfantSauvage && !self.dummy && !self.acted => {
                json!({ "kind": "enfant_sauvage", "targets": others(&|p| p.id != me.id) })
            }
            Phase::LoupNoir if role == Role::LoupNoir && !self.dummy && !self.acted => json!({
                "kind": "loup_noir", "victim": self.victim,
            }),
            Phase::LoupBlanc if role == Role::LoupBlanc && !self.dummy && !self.acted => json!({
                "kind": "loup_blanc", "targets": others(&|p| p.id != me.id && p.role.is_some_and(Role::loup)),
            }),
            Phase::Sorciere if role == Role::Sorciere && !self.dummy && !self.acted => json!({
                "kind": "sorciere",
                "victim": self.victim,
                "vie": self.potion_vie && self.victim.is_some_and(|v| v != me.id || self.settings.sorciere_se_sauve),
                "mort": self.potion_mort,
                "targets": others(&|_| true),
            }),
            Phase::Election => json!({ "kind": "election", "targets": others(&|_| true), "mine": self.votes.get(&me.id) }),
            Phase::Vote => {
                let mut a = json!({ "kind": "vote", "targets": others(&|p| p.id != me.id), "mine": self.votes.get(&me.id) });
                if role == Role::Mentaliste {
                    if let [t] = self.tally(true).as_slice() {
                        let village = self.p(*t).and_then(|p| p.role).is_some_and(|r| !r.loup() && !r.solitaire());
                        a["indice"] = json!({ "cible": t, "village": village });
                    }
                }
                a
            }
            Phase::Garde if role == Role::Garde && !self.dummy && !self.acted => json!({
                "kind": "garde", "targets": others(&|p| Some(p.id) != self.dernier_protege),
            }),
            Phase::JoueurFlute if role == Role::JoueurFlute && !self.dummy && !self.acted => {
                let possibles = self.a_charmer(me.id);
                json!({ "kind": "flute", "nb": possibles.len().min(2), "targets": possibles })
            }
            Phase::Departage if self.captain == Some(me.id) => json!({
                "kind": "departage", "targets": self.tied, "mine": self.votes.get(&me.id).filter(|t| self.tied.contains(t)),
            }),
            Phase::Debat => json!({ "kind": "debat", "ready": me.ready }),
            _ => Value::Null,
        }
    }
}

/// « A, B et C ».
fn joindre(noms: &[String]) -> String {
    match noms {
        [] => String::new(),
        [a] => a.clone(),
        [debut @ .., fin] => format!("{} et {fin}", debut.join(", ")),
    }
}

fn lower_first(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|f| f.to_lowercase().chain(c).collect()).unwrap_or_default()
}

/// Garde l'apparence du personnage telle quelle, mais bornée (pas de données énormes).
fn clean_avatar(v: &Value) -> Value {
    match v {
        Value::Object(m) if v.to_string().len() < 2000 => {
            let mut out = serde_json::Map::new();
            for (k, val) in m.iter().take(24) {
                if val.is_string() || val.is_number() || val.is_boolean() {
                    out.insert(k.chars().take(24).collect(), val.clone());
                }
            }
            Value::Object(out)
        }
        _ => json!({}),
    }
}
