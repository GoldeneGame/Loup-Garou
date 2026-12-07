'use strict';
/* Interface du joueur : connexion, création du personnage, préparation, actions, discussion. */

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let ws = null, S = null, meId = null, deadlineAt = 0, phaseTotal = 1;
let profil = JSON.parse(localStorage.getItem('lg-profil') || 'null') || { nom: '', avatar: avatarAleatoire() };
let editionSeule = false;
const chat = [];
let onglet = 'village';
const nonLus = {};
let prevPhase = null, prevEpoch = null, prevMorts = new Set();
let partie = null;
let choixCupidon = [], choixSorciere = { save: false, kill: null, mode: false };
let carteCachee = localStorage.getItem('lg-carte-cachee') === '1';

// ================================================================= connexion

function connecter() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => envoyer({ type: 'hello', token: localStorage.getItem('lg-token') || '' });
  ws.onmessage = (e) => recevoir(JSON.parse(e.data));
  ws.onclose = () => { toast('Connexion perdue… reconnexion'); setTimeout(connecter, 1500); };
}
function envoyer(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

function recevoir(m) {
  switch (m.type) {
    case 'need_join': ouvrirCreation(false); break;
    case 'welcome':
      meId = m.id; localStorage.setItem('lg-token', m.token);
      $('#accueil').classList.add('hidden');
      ['#top', '#side'].forEach((s) => $(s).classList.remove('hidden'));
      Sound.start();
      break;
    case 'kicked':
      localStorage.removeItem('lg-token'); meId = null;
      ouvrirCreation(false); $('#erreurJoin').textContent = "L'hôte t'a renvoyé du village.";
      break;
    case 'error':
      if (!$('#accueil').classList.contains('hidden')) $('#erreurJoin').textContent = m.text; else toast(m.text);
      break;
    case 'chat_history': chat.length = 0; chat.push(...m.msgs); rendreChat(); break;
    case 'chat': nouveauMessage(m.msg); break;
    case 'chuchotement': {
      // tout le monde voit les messes basses, personne n'entend rien
      const [qui, ...oreilles] = m.ids;
      Village.bubble(qui, '🤫 psst…');
      oreilles.forEach((id) => Village.bubble(id, '👂'));
      break;
    }
    case 'ombre': Village.ombre(m.pres); break;
    case 'state': etat(m); break;
  }
}

// ================================================================= état reçu

function etat(st) {
  const ancien = S;
  S = st;
  if (S.chat_epoch !== prevEpoch) { if (prevEpoch !== null) { chat.length = 0; rendreChat(); } prevEpoch = S.chat_epoch; }
  if (S.remaining != null) {
    deadlineAt = performance.now() + S.remaining;
    if (S.phase !== prevPhase) phaseTotal = Math.max(1, S.remaining);
  } else deadlineAt = 0;

  const changePhase = S.phase !== prevPhase;
  if (S.phase === 'depouillement' && S.urne && (changePhase || !urneT0)) {
    // l'heure d'ouverture de l'urne, même pour qui arrive en cours de route
    const total = (S.urne.debut + S.urne.pas * S.urne.bulletins.length + 2.5) * 1000;
    urneT0 = performance.now() - Math.max(0, total - (S.remaining ?? total));
    nbLus = -1;
  }
  if (S.phase !== 'depouillement') urneT0 = 0;
  if (changePhase) quandPhaseChange(prevPhase, S.phase);
  prevPhase = S.phase;

  // morts : son et feu
  const morts = new Set(S.players.filter((p) => !p.alive && !p.spectator && S.phase !== 'lobby').map((p) => p.id));
  const nouveaux = [...morts].filter((id) => !prevMorts.has(id));
  if (nouveaux.length && ancien) Sound.glas();
  // la maison de chaque innocent mort brûle (un mort dont le rôle est caché compte aussi : rien n'est trahi)
  Village.setBurning(S.players.filter((p) => morts.has(p.id) && !estLoup(p.role)).map((p) => p.id));
  prevMorts = morts;

  if (!S.action || !['cupidon', 'flute'].includes(S.action.kind)) choixCupidon = [];
  if (!S.action || S.action.kind !== 'sorciere') choixSorciere = { save: false, kill: null, mode: false };

  rendreTout();
}

function quandPhaseChange(avant, apres) {
  const nuit = PHASES[apres]?.nuit;
  Sound.ambiance(['vote', 'depouillement'].includes(apres) ? 'vote' : nuit ? 'nuit' : 'jour');
  if (apres === 'loups') Sound.hurlement();
  if (apres === 'aube') Sound.cloche();
  if (apres === 'voyante' || apres === 'amoureux') Sound.mystere();
  if (apres === 'vote') Sound.coeur();
  if (apres === 'distribution') { montrerCarte(); partie = { roleInitial: moi()?.role, comptee: false }; }
  if (apres === 'fin') { const moi = S.winners?.ids?.includes(meId); Sound.victoire(moi); montrerFin(); }
  if (apres === 'lobby') $('#fin').classList.add('hidden');
  if (apres === 'distribution' || apres === 'lobby') { onglet = 'village'; }
  if (S.me && !S.me.alive && S.phase !== 'lobby' && onglet === 'village' && avant && PHASES[avant]?.nuit !== nuit) { /* reste */ }
}

const moi = () => S?.me;
const joueur = (id) => S?.players.find((p) => p.id === id);
const nomDe = (id) => joueur(id)?.name ?? '?';
const enPartie = () => S && S.phase !== 'lobby';

function rendreTout() {
  if (!S) return;
  rendreBandeau();
  rendreLobby();
  rendreOnglets();
  rendreJournal();
  rendreCarnet();
  rendreCarte();
  rendreAction();
  rendreScene();
  majFocus();
  if (S.phase === 'fin' && !$('#fin').classList.contains('hidden')) montrerFin();
}

// ================================================================= bandeau et minuterie

function rendreBandeau() {
  const ph = PHASES[S.phase] || { titre: S.phase, texte: '' };
  let titre = ph.titre, texte = ph.texte;
  if (S.phase === 'aube') titre = `Jour ${S.day} — l'aube`;
  if (['debat', 'vote', 'depouillement'].includes(S.phase)) titre = `Jour ${S.day} — ${ph.titre.toLowerCase()}`;
  if (S.phase === 'loups') titre = `Nuit ${S.night} — les Loups-Garous`;
  if (S.phase === 'fossoyeur' && S.actor) texte = `${nomDe(S.actor)}, le Fossoyeur, creuse une dernière tombe…`;
  if (S.phase === 'chasseur' && S.actor) texte = `${nomDe(S.actor)}, le Chasseur, bande son arc une dernière fois…`;
  if (S.phase === 'succession' && S.actor) texte = `${nomDe(S.actor)}, le Maire, désigne son successeur.`;
  if (S.phase === 'departage' && S.captain) texte = `Égalité ! ${nomDe(S.captain)}, le Maire, a le dernier mot.`;
  if (S.phase === 'verdict' || S.phase === 'aube' || S.phase === 'fin') texte = (S.log.slice(-1)[0]?.t) || texte;
  if (S.phase === 'lobby') texte = `${S.players.length} villageois sur la place`;
  $('#phaseTitre').textContent = titre;
  $('#phaseTexte').textContent = texte;
  const hote = !!moi()?.host;
  document.querySelectorAll('.hote-seul').forEach((b) => b.classList.toggle('hidden', !hote));
  const passer = hote && !['lobby', 'fin'].includes(S.phase);
  $('#bPasser').classList.toggle('hidden', !passer);
  document.body.classList.toggle('avec-passer', passer);
  $('#bArreter').classList.toggle('hidden', !hote || S.phase === 'lobby');
  $('#bInviter').classList.toggle('hidden', !hote);
  // le personnage ne se modifie que sur la place, entre deux parties
  $('#bPerso').classList.toggle('hidden', S.phase !== 'lobby');
  if (S.phase !== 'lobby' && editionSeule && !$('#accueil').classList.contains('hidden')) $('#accueil').classList.add('hidden');
  $('#bHote').classList.toggle('hidden', hote);
  $('#bSon').textContent = Sound.on ? '🔊' : '🔇';
}

/** Les bulletins déjà lus à voix haute. */
let urneT0 = 0, nbLus = -1;
function bulletinsLus() {
  if (!S?.urne || !urneT0) return [];
  const ecoule = (performance.now() - urneT0) / 1000;
  const n = Math.floor((ecoule - S.urne.debut) / S.urne.pas) + 1;
  return S.urne.bulletins.slice(0, Math.max(0, Math.min(S.urne.bulletins.length, n)));
}

function tickMinuterie() {
  if (S?.phase === 'depouillement') {
    const n = bulletinsLus().length;
    if (n !== nbLus) { if (nbLus >= 0 && n > nbLus) Sound.clic(); nbLus = n; rendreAction(); rendreScene(); }
  }
  const t = $('#timer');
  if (!deadlineAt || !S || ['lobby', 'fin'].includes(S.phase)) { t.classList.add('hidden'); return; }
  const reste = Math.max(0, deadlineAt - performance.now());
  t.classList.remove('hidden');
  const s = Math.ceil(reste / 1000);
  $('#timerTxt').textContent = s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s;
  $('#timerArc').style.strokeDashoffset = 106.8 * (1 - reste / phaseTotal);
  t.classList.toggle('urgent', s <= 10);
}
setInterval(tickMinuterie, 250);

// ================================================================= préparation (lobby)

let cleLobby = '';
let envoiReglages = null;

function joueursComptes() {
  return S.players.filter((p) => !(p.host && !S.settings.hote_joue));
}

function rendreLobby() {
  const box = $('#lobby');
  if (S.phase !== 'lobby') { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const cle = JSON.stringify([S.settings, S.players.map((p) => [p.id, p.name, p.connected, p.host, p.avatar]), moi()?.host]);
  if (cle === cleLobby) return;
  // ne pas reconstruire sous les doigts de l'hôte pendant qu'il fait glisser un curseur
  if (document.activeElement && box.contains(document.activeElement) && document.activeElement.type === 'range') return;
  cleLobby = cle;

  const hote = !!moi()?.host;
  const lj = $('#lobbyJoueurs');
  lj.innerHTML = `<h3>Villageois (${S.players.length})</h3>`;
  for (const p of S.players) {
    const l = el('div', 'joueur-ligne');
    const c = el('canvas'); c.width = 34; c.height = 40; miniature(c, p.avatar);
    l.append(c);
    l.append(el('span', 'nom' + (p.connected ? '' : ' off'), `${esc(p.name)}${p.host ? ' 👑' : ''}${p.id === meId ? ' <em>(toi)</em>' : ''}${p.connected ? '' : ' 💤'}`));
    if (hote && p.id !== meId) {
      const b = el('button', '', '✕'); b.title = 'Renvoyer du village';
      b.onclick = () => { if (confirm(`Renvoyer ${p.name} du village ?`)) envoyer({ type: 'kick', target: p.id }); };
      l.append(b);
    }
    lj.append(l);
  }

  const lr = $('#lobbyReglages');
  lr.innerHTML = '';
  const st = S.settings;
  const n = joueursComptes().length;
  const voleur = (st.roles.voleur || 0) > 0;
  const cartes = n + (voleur ? 2 : 0);
  const somme = Object.entries(st.roles).reduce((a, [r, c]) => a + (r === 'villageois' ? 0 : c), 0);
  const villageois = cartes - somme;
  const loups = st.roles.loup_garou || 0, meute = loups + (st.roles.loup_blanc || 0);
  let probleme = '';
  if (n < 3) probleme = 'Il faut au moins 3 joueurs.';
  else if (loups < 1) probleme = 'Il faut au moins un Loup-Garou.';
  else if (meute * 2 >= n) probleme = 'Trop de loups : moins de la moitié des joueurs.';
  else if (villageois < 0) probleme = `Trop de rôles : retire-en ${-villageois}.`;

  lr.append(el('h3', '', 'Composition'));
  for (const r of ORDRE_ROLES) {
    const info = ROLES[r];
    const c = r === 'villageois' ? Math.max(0, villageois) : (st.roles[r] || 0);
    const ligne = el('div', 'role-ligne' + (c ? '' : ' zero'));
    ligne.append(el('span', 'emoji', info.emoji));
    const nm = el('span', 'nom', info.nom + (info.auto ? ' <em style="color:var(--pale);font-size:12px">(complète)</em>' : ''));
    nm.title = info.desc; ligne.append(nm);
    const cpt = el('div', 'compteur');
    if (hote && !info.auto) {
      const moins = el('button', '', '−'); moins.disabled = c <= 0;
      const plus = el('button', '', '+'); plus.disabled = !info.multiple && c >= 1;
      moins.onclick = () => changerRole(r, -1); plus.onclick = () => changerRole(r, +1);
      cpt.append(moins, el('span', '', c), plus);
    } else cpt.append(el('span', '', c));
    ligne.append(cpt);
    lr.append(ligne);
  }
  const paquet = el('div', 'paquet');
  for (const r of ORDRE_ROLES) {
    const c = r === 'villageois' ? Math.max(0, villageois) : (st.roles[r] || 0);
    for (let i = 0; i < c; i++) paquet.append(el('span', '', ROLES[r].emoji));
  }
  lr.append(paquet);
  lr.append(el('div', 'bilan' + (probleme ? ' ko' : ''), probleme || `${cartes} cartes pour ${n} joueurs${voleur ? ' (dont 2 au centre pour le Voleur)' : ''}. Les rôles seront tirés au hasard.`));

  if (hote) {
    const bc = el('button', '', '⚖ Composition conseillée');
    bc.style.marginTop = '8px'; bc.onclick = compositionConseillee;
    lr.append(bc);
  }

  lr.append(el('h3', '', 'Règles'));
  const opts = [
    ['capitaine', 'Élire un Maire (voix double, tranche les égalités)'],
    ['reveler_roles', 'Révéler le rôle des morts'],
    ['morts_voient_tout', 'Les morts voient tous les rôles'],
    ['sorciere_se_sauve', 'La Sorcière peut se sauver elle-même'],
    ['hote_joue', "L'hôte joue aussi (sinon il anime et voit tout)"],
    ['vote_secret', 'Vote secret, puis dépouillement des bulletins un à un'],
    ['guetteurs', 'La nuit, les villageois peuvent guetter à leur fenêtre (à l\'essai)'],
  ];
  for (const [k, label] of opts) {
    const o = el('label', 'option', `<span>${label}</span>`);
    const c = el('input'); c.type = 'checkbox'; c.checked = !!st[k]; c.disabled = !hote;
    c.onchange = () => majReglage(k, c.checked);
    o.append(c); lr.append(o);
  }
  const curseurs = [
    ['duree_nuit', 'Temps par rôle la nuit', 15, 120, 5, (v) => `${v} s`],
    ['duree_debat', 'Durée du débat', 30, 900, 15, (v) => `${Math.floor(v / 60)} min${v % 60 ? ' ' + (v % 60) + ' s' : ''}`],
    ['duree_vote', 'Durée du vote', 15, 180, 5, (v) => `${v} s`],
    ['risque_petite_fille', 'Risque pour la Petite Fille', 0, 100, 5, (v) => `${v} %`],
  ];
  {
    const o = el('label', 'option', "<span>Débat avant le vote (se promener, puis s'asseoir sur un rondin)</span>");
    const c = el('input'); c.type = 'checkbox'; c.checked = st.conseil !== false; c.disabled = !hote;
    c.onchange = () => { majReglage('conseil', c.checked); rendreLobby(); };
    o.append(c); lr.append(o);
  }
  for (const [k, label, min, max, step, fmt] of curseurs) {
    if (k === 'duree_debat' && st.conseil === false) continue;
    const o = el('div', 'option', `<span>${label}</span>`);
    const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = st[k]; r.disabled = !hote;
    const v = el('span', 'val', fmt(st[k]));
    r.oninput = () => { v.textContent = fmt(+r.value); majReglage(k, +r.value, 400); };
    r.onchange = () => { r.blur(); };
    o.append(r, v); lr.append(o);
  }

  if (hote) {
    const b = el('button', 'principal', '🌙 Lancer la partie'); b.id = 'bLancer';
    b.disabled = !!probleme;
    b.onclick = () => envoyer({ type: 'start' });
    lr.append(b);
  } else {
    lr.append(el('p', 'attente', "En attendant que l'hôte lance la partie, flâne sur la place du village…"));
  }
}

function majReglage(k, v, delai = 0) {
  S.settings[k] = v;
  clearTimeout(envoiReglages);
  envoiReglages = setTimeout(() => envoyer({ type: 'settings', settings: S.settings }), delai);
}
function changerRole(r, d) {
  const roles = { ...S.settings.roles };
  roles[r] = Math.max(0, (roles[r] || 0) + d);
  majReglage('roles', roles);
  cleLobby = ''; rendreLobby();
}
function compositionConseillee() {
  const n = joueursComptes().length;
  const roles = {
    loup_garou: n <= 5 ? 1 : n <= 8 ? 2 : n <= 11 ? 3 : Math.floor(n / 4),
    voyante: 1,
    sorciere: n >= 6 ? 1 : 0,
    chasseur: n >= 7 ? 1 : 0,
    cupidon: n >= 8 ? 1 : 0,
    petite_fille: n >= 10 ? 1 : 0,
  };
  majReglage('roles', roles);
  cleLobby = ''; rendreLobby();
}

function miniature(c, av) {
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.save(); g.translate(c.width / 2, c.height - 2); g.scale(0.5, 0.5);
  drawAvatar(g, av, { t: 0, seed: 1 });
  g.restore();
}

// ================================================================= colonne de droite

function canaux() {
  const m = moi(); if (!m) return ['village'];
  const c = ['village'];
  const loup = estLoup(m.role) && !m.spectator;
  if (enPartie() && (loup || m.omniscient)) c.push('loups');
  if (enPartie() && m.role === 'petite_fille' && !m.spectator) c.push('espion');
  if (enPartie() && (!m.alive || m.spectator)) c.push('morts');
  const vivant = m.alive && !m.spectator;
  if (enPartie() && ((vivant && S.phase === 'debat') || chat.some((x) => x.ch === 'chuchote'))) c.splice(1, 0, 'chuchote');
  return c;
}
const NOMS_CANAUX = { village: '💬 Village', chuchote: '🤫 Chuchoter', loups: '🐺 Loups', espion: '👁 Espionnage', morts: '👻 Morts', journal: '📜 Journal', carnet: '📓 Carnet' };

// L'état arrive plusieurs fois par seconde (chaque pas pendant le débat) : on ne redessine
// les onglets et les messages que s'ils ont vraiment changé, sinon le chat clignote et saute.
let cleOnglets = '', cleChat = '';
function rendreOnglets() {
  const liste = [...canaux(), 'journal', 'carnet'];
  if (!liste.includes(onglet)) onglet = 'village';
  const cle = [liste.join(','), onglet, enPartie(), JSON.stringify(nonLus)].join('|');
  if (cle !== cleOnglets) { cleOnglets = cle; dessinerOnglets(liste); }
  const estChat = !['journal', 'carnet'].includes(onglet);
  $('#vueChat').classList.toggle('hidden', !estChat);
  $('#vueJournal').classList.toggle('hidden', onglet !== 'journal');
  $('#vueCarnet').classList.toggle('hidden', onglet !== 'carnet');
  if (estChat) { rendreChat(); majSaisie(); }
  Village.setPortee(onglet === 'chuchote' && S?.phase === 'debat');
}

function dessinerOnglets(liste) {
  const nav = $('#onglets');
  nav.innerHTML = '';
  for (const o of liste) {
    if (o === 'carnet' && !enPartie()) continue;
    const b = el('button', o === onglet ? 'on' : '', NOMS_CANAUX[o]);
    if (nonLus[o] && o !== onglet) b.append(el('span', 'nb', nonLus[o]));
    b.onclick = () => { onglet = o; nonLus[o] = 0; rendreOnglets(); };
    nav.append(b);
  }
}

function peutEcrire(ch) {
  const m = moi(); if (!m || !S) return false;
  const libre = ['lobby', 'fin'].includes(S.phase);
  const nuit = PHASES[S.phase]?.nuit && !libre;
  if (ch === 'village') return libre || (m.spectator && m.host) || (m.alive && !m.spectator && !nuit);
  if (ch === 'loups') return !libre && m.alive && estLoup(m.role) && !m.spectator && nuit;
  if (ch === 'morts') return !libre && (!m.alive || m.spectator);
  if (ch === 'chuchote') return S.phase === 'debat' && m.alive && !m.spectator;
  return false;
}

function majSaisie() {
  const ok = peutEcrire(onglet);
  const i = $('#saisie');
  i.disabled = !ok;
  $('#formChat').classList.toggle('ferme', !ok);
  const m = moi();
  i.placeholder = ok ? { village: 'Parler au village…', loups: 'Comploter avec la meute…', morts: 'Murmurer entre fantômes…', chuchote: 'Chuchoter à ceux qui sont dans ton cercle…' }[onglet]
    : onglet === 'espion' ? 'Tu écoutes en silence…'
    : onglet === 'chuchote' ? 'On ne chuchote que pendant le débat.'
    : onglet === 'loups' ? 'La meute ne parle que la nuit.'
    : m && !m.alive ? 'Les morts ne parlent plus aux vivants…' : 'Chut… le village dort.';
}

/** Ce qui change quand les messages de l'onglet affiché changent. */
function cleDuChat(msgs) { return onglet + '|' + prevEpoch + '|' + msgs.length + '|' + (msgs.length ? msgs[msgs.length - 1].text : ''); }
function rendreChat() {
  const box = $('#messages');
  if (!box) return;
  const tous = chat.filter((m) => m.ch === onglet), msgs = tous.slice(-150);
  const cle = cleDuChat(tous);
  if (cle === cleChat) return;
  const autreOnglet = !cleChat.startsWith(onglet + '|');
  cleChat = cle;
  // on reste là où le joueur lisait, sauf s'il était déjà en bas (ou qu'il change d'onglet)
  const bas = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  const haut = box.scrollTop;
  box.innerHTML = '';
  for (const m of msgs) box.append(ligneMessage(m));
  box.scrollTop = bas || autreOnglet ? box.scrollHeight : haut;
}
function ligneMessage(m) {
  const cls = 'msg ' + m.ch + (m.from === meId ? ' moi' : '');
  if (m.ch === 'chuchote') {
    const a = (m.to || []).filter((id) => id !== m.from).map((id) => (id === meId ? 'toi' : nomDe(id)));
    return el('div', cls, `<b>${esc(m.name)}</b> <small>→ ${esc(a.join(', '))}</small> : ${esc(m.text)}`);
  }
  return el('div', cls, `<b>${esc(m.name)}</b> : ${esc(m.text)}`);
}
function nouveauMessage(m) {
  chat.push(m);
  if (chat.length > 500) chat.splice(0, 100);
  if (m.from && (m.ch === 'village' || m.ch === 'loups')) Village.bubble(m.from, m.text);
  if (m.ch === onglet) {
    const box = $('#messages');
    const bas = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.append(ligneMessage(m));
    if (bas || m.from === meId) box.scrollTop = box.scrollHeight;
    cleChat = cleDuChat(chat.filter((x) => x.ch === onglet)); // déjà affiché : inutile de tout redessiner
  } else { nonLus[m.ch] = (nonLus[m.ch] || 0) + 1; rendreOnglets(); }
}

$('#formChat').onsubmit = (e) => {
  e.preventDefault();
  const t = $('#saisie').value.trim();
  if (!t) return;
  envoyer({ type: 'chat', ch: onglet, text: t });
  $('#saisie').value = '';
};

let cleJournal = '';
function rendreJournal() {
  const cle = JSON.stringify(S.log);
  if (cle === cleJournal) return;
  const nouveau = cleJournal && onglet !== 'journal';
  cleJournal = cle;
  const box = $('#vueJournal');
  box.innerHTML = '';
  for (const l of S.log) box.append(el('div', 'log ' + l.k, esc(l.t)));
  box.scrollTop = box.scrollHeight;
  if (nouveau) { nonLus.journal = (nonLus.journal || 0) + 1; }
}

let nbNotes = 0;
function rendreCarnet() {
  const notes = moi()?.notes || [];
  const box = $('#vueCarnet');
  if (notes.length > nbNotes && nbNotes > 0 && onglet !== 'carnet') { nonLus.carnet = (nonLus.carnet || 0) + notes.length - nbNotes; }
  if (notes.length > nbNotes && nbNotes > 0) toast(notes[notes.length - 1], true);
  const cle = JSON.stringify(notes);
  if (notes.length === nbNotes && box.dataset.cle === cle) return;
  box.dataset.cle = cle;
  nbNotes = notes.length;
  box.innerHTML = notes.length ? '' : '<p class="attente">Ton carnet est vide. Les secrets que tu apprendras s\'inscriront ici.</p>';
  for (const n of notes) box.append(el('div', 'note', esc(n)));
}

// ================================================================= ma carte

function rendreCarte() {
  const m = moi();
  const c = $('#maCarte');
  if (!m || !m.role || !enPartie()) { c.classList.add('hidden'); return; }
  const r = ROLES[m.role];
  c.classList.remove('hidden');
  c.classList.toggle('cachee', carteCachee);
  c.classList.toggle('mort', !m.alive);
  c.style.setProperty('--glow', r.couleur + '88');
  c.innerHTML = `<div class="emoji">${cachet(m.role, 64)}</div><div class="nom">${r.nom}</div>
    <div class="camp">${m.alive ? CAMPS[r.camp] : '✝ Mort·e'}</div>
    <div class="desc">${r.desc}<br><br><b>But :</b> ${r.but}${m.lover ? `<br><br>💘 Amoureux·se de <b>${esc(nomDe(m.lover))}</b>` : ''}
    <br><br><a href="#" id="lienCacher">${carteCachee ? '👁 Montrer ma carte' : '🙈 Cacher ma carte (stream)'}</a></div>`;
  const lien = c.querySelector('#lienCacher');
  lien.onclick = (e) => { e.preventDefault(); e.stopPropagation(); carteCachee = !carteCachee; localStorage.setItem('lg-carte-cachee', carteCachee ? '1' : '0'); rendreCarte(); };
}
$('#maCarte').onclick = () => $('#maCarte').classList.toggle('ouverte');

/** Le parchemin du destin : il se déroule, le cachet de cire s'y imprime, puis il part en fumée. */
function montrerCarte() {
  const m = moi();
  if (!m || !m.role) return;
  const r = ROLES[m.role];
  $('#pSceau').innerHTML = cachet(m.role, 190);
  $('#pNom').textContent = r.nom;
  $('#pCamp').textContent = CAMPS[r.camp];
  $('#pDesc').textContent = r.desc;
  $('#pBut').innerHTML = `<b>Ton but :</b> ${esc(r.but)}`;
  const rv = $('#reveal'), p = $('#parchemin');
  document.querySelectorAll('.incendie').forEach((e) => e.remove());
  rv.classList.remove('hidden', 'part');
  p.classList.remove('deroule', 'scelle', 'brule');
  void p.offsetWidth;
  p.classList.add('deroule');
  setTimeout(() => p.classList.add('scelle'), 1100);
  $('#pOk').disabled = false;
}

$('#pOk').onclick = () => {
  const rv = $('#reveal'), p = $('#parchemin');
  if (p.classList.contains('brule')) return;
  $('#pOk').disabled = true;
  envoyer({ type: 'role_vu' });
  p.classList.add('brule');
  const DUREE = 2400; // même durée que l'animation CSS « brule »
  incendieParchemin(p.querySelector('.feuille').getBoundingClientRect(), DUREE);
  setTimeout(() => rv.classList.add('part'), DUREE);
  setTimeout(() => { rv.classList.add('hidden'); rv.classList.remove('part'); }, DUREE + 1300);
};

/** Flammes, fumée et braises qui suivent le front de combustion du parchemin, puis se dissipent au-dessus du village. */
function incendieParchemin(box, duree) {
  const cv = document.createElement('canvas');
  cv.className = 'incendie';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  document.body.append(cv);
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const sprite = (stops) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return c;
  };
  const SP = {
    blanc: sprite([[0, 'rgba(255,255,230,1)'], [0.35, 'rgba(255,230,140,.8)'], [1, 'rgba(255,180,60,0)']]),
    orange: sprite([[0, 'rgba(255,200,80,1)'], [0.4, 'rgba(255,120,20,.7)'], [1, 'rgba(200,40,0,0)']]),
    rouge: sprite([[0, 'rgba(230,80,20,.9)'], [0.5, 'rgba(150,30,5,.45)'], [1, 'rgba(60,10,0,0)']]),
    fumee: sprite([[0, 'rgba(58,52,48,.55)'], [0.55, 'rgba(45,40,38,.3)'], [1, 'rgba(30,28,26,0)']]),
    lueur: sprite([[0, 'rgba(255,150,50,.35)'], [1, 'rgba(255,90,20,0)']]),
  };
  // le front : un arc de cercle centré sous le coin bas-droit, qui grandit jusqu'à tout avaler
  const cx = box.left + box.width * 1.04, cy = box.top + box.height * 1.08;
  const rMax = 1.5 * Math.hypot(box.width * 1.04, box.height * 1.08); // comme le masque CSS (farthest-corner)
  const dans = (x, y) => x > box.left && x < box.right && y > box.top && y < box.bottom;
  const parts = [];
  const r = (a, b) => a + Math.random() * (b - a);
  const t0 = performance.now();
  let last = t0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = (now - t0) / duree;
    // naissances le long du front
    if (k < 1.03) {
      const R = Math.max(0, k) * rMax;
      for (let n = 0; n < 26; n++) {
        const a = r(Math.PI, Math.PI * 1.5);
        const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
        if (!dans(x, y)) continue;
        const u = Math.random();
        if (u < 0.6) parts.push({ t: 'f', x, y, vx: r(-15, 15), vy: r(-150, -60), v: 0, max: r(0.35, 0.75), s: r(14, 34) });
        else if (u < 0.88) parts.push({ t: 's', x: x + r(-10, 10), y: y - r(0, 20), vx: r(-25, 35), vy: r(-70, -35), v: 0, max: r(2.2, 3.6), s: r(26, 46) });
        else parts.push({ t: 'b', x, y, vx: r(-50, 50), vy: r(-200, -90), v: 0, max: r(0.9, 1.9), s: r(1.2, 2.6), ph: r(0, 7) });
      }
    }
    g.clearRect(0, 0, innerWidth, innerHeight);
    // fumée d'abord (derrière les flammes)
    g.globalCompositeOperation = 'source-over';
    for (const q of parts) {
      q.v += dt;
      if (q.t !== 's') continue;
      q.x += (q.vx + 18) * dt; q.y += q.vy * dt; q.vy *= 0.995; q.s += 46 * dt;
      const a = Math.sin(Math.min(1, q.v / q.max) * Math.PI) * 0.9;
      g.globalAlpha = a; g.drawImage(SP.fumee, q.x - q.s, q.y - q.s, q.s * 2, q.s * 2);
    }
    g.globalCompositeOperation = 'lighter';
    // lueur générale sur le front
    if (k < 1) {
      const R = k * rMax, lx = cx - R * 0.71, ly = cy - R * 0.71;
      g.globalAlpha = 0.8 * Math.sin(Math.min(1, k * 1.3) * Math.PI) + 0.2;
      g.drawImage(SP.lueur, lx - 260, ly - 260, 520, 520);
    }
    for (const q of parts) {
      const e = q.v / q.max;
      if (q.t === 'f') {
        q.x += q.vx * dt + Math.sin(q.v * 18 + q.s) * 0.6; q.y += q.vy * dt; q.vy -= 60 * dt;
        const s = q.s * (1 - e * 0.65);
        g.globalAlpha = (1 - e) * (0.75 + Math.random() * 0.25);
        g.drawImage(e < 0.3 ? SP.blanc : e < 0.65 ? SP.orange : SP.rouge, q.x - s, q.y - s * 1.3, s * 2, s * 2.6);
      } else if (q.t === 'b') {
        q.vx += Math.sin(q.v * 6 + q.ph) * 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy *= 0.99;
        g.globalAlpha = (1 - e) * (0.6 + Math.sin(q.v * 30 + q.ph) * 0.4);
        g.fillStyle = e < 0.5 ? '#ffe08a' : '#ff8a30';
        g.fillRect(q.x, q.y, q.s, q.s);
        g.drawImage(SP.orange, q.x - q.s * 3, q.y - q.s * 3, q.s * 6, q.s * 6);
      }
    }
    g.globalAlpha = 1;
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].v >= parts[i].max) parts.splice(i, 1);
    if (k < 1.03 || parts.length) requestAnimationFrame(frame);
    else cv.remove();
  }
  requestAnimationFrame(frame);
}

// ================================================================= action en cours

function puces(ids, onPick, choisis = []) {
  const d = el('div', 'puces');
  for (const id of ids) {
    const b = el('button', choisis.includes(id) ? 'actif' : '', esc(nomDe(id)));
    b.onclick = () => { Sound.clic(); onPick(id); };
    d.append(b);
  }
  return d;
}

let cibleClic = null;
Village.onPick((id) => { Sound.clic(); if (cibleClic) cibleClic(id); });
Village.onMove((d) => envoyer({ type: 'aller', x: d.x, y: d.y, siege: d.siege }));

function rendreAction() {
  const box = $('#action');
  const a = S.action, m = moi();
  box.className = '';
  box.innerHTML = '';
  cibleClic = null;
  let titre = '', info = '';
  const contenu = [];

  if (S.phase === 'lobby' || !m) { box.classList.add('hidden'); return; }
  if (S.phase === 'fin') {
    titre = (S.log.slice(-1)[0]?.t) || 'Fin de la partie';
    const b1 = el('button', '', '📜 Voir le résumé'); b1.onclick = montrerFin;
    const bx = el('div', 'boutons'); bx.append(b1);
    if (m.host) { const b = el('button', 'principal', '🔄 Nouvelle partie'); b.onclick = () => envoyer({ type: 'lobby' }); bx.append(b); }
    contenu.push(bx);
  } else if (!a) {
    if (m.spectator) { titre = m.omniscient ? "👁 Tu observes la partie (tu vois tous les rôles)" : '👁 Tu observes la partie'; }
    else if (!m.alive) { titre = '👻 Tu es mort·e'; info = 'Tu peux encore parler avec les autres fantômes (onglet 👻 Morts).'; }
    else if (S.phase === 'distribution') { titre = '📜 Découvre ton destin'; info = 'Lis ton parchemin, puis clique sur « Ok ! ». Ta carte reste en bas à gauche.'; }
    else if (PHASES[S.phase]?.nuit) {
      titre = '💤 Tu dors…';
      info = S.phase === 'voyante' && m.role === 'voyante' ? 'Ta vision est faite. Regarde ton carnet.' : 'Ferme les yeux et attends le lever du jour.';
    } else if (S.phase === 'aube') { titre = '☀ Le village se réveille'; info = 'Découvrez qui n\'a pas survécu à la nuit.'; }
    else if (['chasseur', 'succession', 'fossoyeur'].includes(S.phase)) { titre = PHASES[S.phase].texte; }
    else if (S.phase === 'verdict') { titre = '⚖ Le verdict est tombé'; }
    else if (S.phase === 'depouillement' && S.urne) {
      const lus = bulletinsLus();
      titre = '📜 Dépouillement';
      info = lus.length ? `${lus.length}/${S.urne.bulletins.length} bulletins lus` : "On ouvre l'urne…";
      const liste = el('div', 'urne');
      lus.forEach(([v, t], i) => {
        const l = el('div', 'bulletin' + (i === lus.length - 1 ? ' nouveau' : ''), `🗳 <b>${esc(nomDe(v))}</b> vote contre <b>${esc(nomDe(t))}</b>${S.captain === v ? ' <small>(voix double)</small>' : ''}`);
        liste.append(l);
      });
      contenu.push(liste);
    }
    else { box.classList.add('hidden'); return; }
  } else {
    const k = a.kind;
    if (k === 'voleur') {
      titre = '🃏 Échange ta carte';
      info = a.forced ? 'Les deux cartes sont des Loups-Garous : tu dois en prendre une.' : 'Prends une des deux cartes du centre, ou garde la tienne.';
      const cartes = el('div', 'cartes-voleur');
      a.cards.forEach((r, i) => {
        const c = el('div', 'mini-carte', `<div class="emoji">${ROLES[r].emoji}</div><div>${ROLES[r].nom}</div>`);
        c.title = ROLES[r].desc;
        c.onclick = () => envoyer({ type: 'voleur', choice: i });
        cartes.append(c);
      });
      contenu.push(cartes);
      if (!a.forced) { const b = el('button', '', 'Garder ma carte'); b.onclick = () => envoyer({ type: 'voleur', choice: null }); const bx = el('div', 'boutons'); bx.append(b); contenu.push(bx); }
    } else if (k === 'cupidon') {
      titre = '💘 Désigne deux amoureux';
      info = choixCupidon.length ? `Choisis : ${choixCupidon.map(nomDe).join(' ❤ ')}` : 'Clique sur deux villageois (tu peux te choisir).';
      const pick = (id) => {
        choixCupidon = choixCupidon.includes(id) ? choixCupidon.filter((x) => x !== id) : [...choixCupidon, id].slice(-2);
        rendreAction(); rendreScene();
      };
      cibleClic = pick;
      contenu.push(puces(a.targets, pick, choixCupidon));
      const b = el('button', 'principal', '💘 Unir ces deux cœurs'); b.disabled = choixCupidon.length !== 2;
      b.onclick = () => envoyer({ type: 'cupidon', a: choixCupidon[0], b: choixCupidon[1] });
      const bx = el('div', 'boutons'); bx.append(b); contenu.push(bx);
    } else if (k === 'flute') {
      titre = '🎶 Charme deux joueurs';
      info = choixCupidon.length ? `Choisis : ${choixCupidon.map((i) => esc(nomDe(i))).join(' 🎶 ')}` : `Clique sur ${a.nb} joueur${a.nb > 1 ? 's' : ''} pas encore charmé${a.nb > 1 ? 's' : ''}.`;
      const pick = (id) => {
        choixCupidon = choixCupidon.includes(id) ? choixCupidon.filter((x) => x !== id) : [...choixCupidon, id].slice(-a.nb);
        rendreAction(); rendreScene();
      };
      cibleClic = pick;
      contenu.push(puces(a.targets, pick, choixCupidon));
      const b = el('button', 'principal', '🎶 Jouer de la flûte'); b.disabled = choixCupidon.length !== a.nb;
      b.onclick = () => envoyer({ type: 'flute', a: choixCupidon[0], b: choixCupidon[1] });
      const bx = el('div', 'boutons'); bx.append(b); contenu.push(bx);
    } else if (k === 'garde') {
      titre = '🛡 Sur qui veiller cette nuit ?';
      info = 'Celui que tu protèges ne peut pas être dévoré cette nuit (jamais deux nuits de suite le même).';
      cibleClic = (id) => envoyer({ type: 'garde', target: id });
      contenu.push(puces(a.targets, cibleClic));
    } else if (k === 'voyante') {
      titre = '🔮 Sonde l\'âme d\'un villageois';
      if (a.done) { info = (m.notes.slice(-1)[0]) || ''; }
      else {
        info = 'Clique sur le joueur dont tu veux connaître le rôle.';
        cibleClic = (id) => envoyer({ type: 'voyante', target: id });
        contenu.push(puces(a.targets, cibleClic));
      }
    } else if (k === 'loups') {
      box.classList.add('loups');
      titre = '🐺 Choisissez votre victime';
      const mien = a.votes.find(([w]) => w === meId)?.[1];
      const autres = a.votes.filter(([w]) => w !== meId).map(([w, t]) => `${esc(nomDe(w))} → ${esc(nomDe(t))}`);
      info = (autres.length ? 'La meute : ' + autres.join(' · ') : 'Mettez-vous d\'accord (onglet 🐺 Loups).') ;
      cibleClic = (id) => envoyer({ type: 'loup', target: id === mien ? null : id });
      contenu.push(puces(a.targets, cibleClic, mien ? [mien] : []));
    } else if (k === 'loup_blanc') {
      box.classList.add('loups');
      titre = '🤍 Une proie de choix…';
      info = 'Tu peux égorger un loup de ta meute, ou épargner tout le monde cette nuit.';
      cibleClic = (id) => envoyer({ type: 'loup_blanc', target: id });
      contenu.push(puces(a.targets, cibleClic));
      const b = el('button', '', '😶 Épargner la meute');
      b.onclick = () => envoyer({ type: 'loup_blanc', target: null });
      const bx = el('div', 'boutons'); bx.append(b); contenu.push(bx);
    } else if (k === 'petite_fille') {
      titre = a.spying ? '👁 Tu espionnes les loups…' : '👧 Les loups rôdent…';
      if (a.spying) {
        const cibles = [...new Set(a.cibles)].map(nomDe);
        info = cibles.length ? `Les loups regardent : ${cibles.map(esc).join(', ')}` : 'Les loups hésitent encore… (onglet 👁 Espionnage)';
      } else info = `Tu peux entrouvrir les yeux pour les espionner… (risque d'être vue : ${S.settings.risque_petite_fille} %)`;
      const b = el('button', a.spying ? 'actif' : 'principal', a.spying ? '😌 Refermer les yeux' : '👁 Entrouvrir les yeux');
      b.onclick = () => envoyer({ type: 'espionner', on: !a.spying });
      const bx = el('div', 'boutons'); bx.append(b); contenu.push(bx);
    } else if (k === 'sorciere') {
      titre = '🧪 Tes potions';
      info = a.victim ? `Les loups ont attaqué <b>${esc(nomDe(a.victim))}</b> cette nuit.` : 'Les loups n\'ont attaqué personne cette nuit.';
      const bx = el('div', 'boutons');
      if (a.victim && a.vie) {
        const b = el('button', choixSorciere.save ? 'actif' : '', `💚 Sauver ${esc(nomDe(a.victim))}`);
        b.onclick = () => { choixSorciere.save = !choixSorciere.save; rendreAction(); };
        bx.append(b);
      } else if (a.victim) bx.append(el('span', 'info', a.vie === false ? 'Potion de vie indisponible.' : ''));
      if (a.mort) {
        const b = el('button', choixSorciere.mode || choixSorciere.kill ? 'actif' : '', choixSorciere.kill ? `☠ Empoisonner ${esc(nomDe(choixSorciere.kill))}` : '☠ Empoisonner…');
        b.onclick = () => { if (choixSorciere.kill) { choixSorciere.kill = null; choixSorciere.mode = false; } else choixSorciere.mode = !choixSorciere.mode; rendreAction(); rendreScene(); };
        bx.append(b);
      }
      contenu.push(bx);
      if (choixSorciere.mode) {
        const pick = (id) => { choixSorciere.kill = id; choixSorciere.mode = false; rendreAction(); rendreScene(); };
        cibleClic = pick;
        contenu.push(el('div', 'info', 'Qui empoisonner ?'));
        contenu.push(puces(a.targets, pick));
      }
      const v = el('button', 'principal', choixSorciere.save || choixSorciere.kill ? '✔ Valider' : '😴 Ne rien faire et dormir');
      v.onclick = () => envoyer({ type: 'sorciere', save: choixSorciere.save, kill: choixSorciere.kill });
      const bx2 = el('div', 'boutons'); bx2.append(v); contenu.push(bx2);
    } else if (k === 'fossoyeur') {
      titre = '⚰ Creuse une dernière tombe';
      info = "Désigne un joueur : le village saura qu'entre lui et un autre joueur tiré au sort, l'un est un loup et l'autre non.";
      cibleClic = (id) => envoyer({ type: 'fossoyeur', target: id });
      contenu.push(puces(a.targets, cibleClic));
    } else if (k === 'enfant_sauvage') {
      titre = '🌿 Choisis ton modèle';
      info = "Si ton modèle meurt, tu deviendras un Loup-Garou.";
      cibleClic = (id) => envoyer({ type: 'modele', target: id });
      contenu.push(puces(a.targets, cibleClic));
    } else if (k === 'loup_noir') {
      box.classList.add('loups');
      titre = '🖤 Mordre sans tuer ?';
      info = `La meute a choisi <b>${esc(nomDe(a.victim))}</b>. Tu peux l'infecter (une seule fois dans la partie) : il survivra et deviendra un Loup-Garou.`;
      const oui = el('button', 'principal', '🖤 Infecter');
      oui.onclick = () => envoyer({ type: 'loup_noir', infect: true });
      const non = el('button', '', '🩸 Le laisser mourir');
      non.onclick = () => envoyer({ type: 'loup_noir', infect: false });
      const bx = el('div', 'boutons'); bx.append(oui, non); contenu.push(bx);
    } else if (k === 'chasseur') {
      titre = '🏹 Tu meurs… emporte quelqu\'un avec toi !';
      info = 'Clique sur le joueur à abattre.';
      cibleClic = (id) => envoyer({ type: 'chasseur', target: id });
      contenu.push(puces(a.targets, cibleClic));
    } else if (k === 'succession') {
      titre = '🎖 Désigne ton successeur';
      info = 'Qui deviendra Maire après toi ?';
      cibleClic = (id) => envoyer({ type: 'succession', target: id });
      contenu.push(puces(a.targets, cibleClic));
    } else if (k === 'departage') {
      titre = '🎖 Égalité : à toi de trancher';
      info = 'En tant que Maire, tu as le dernier mot. Qui sera exécuté ?'
        + (a.mine ? ` Sans choix de ta part, ton vote contre <b>${esc(nomDe(a.mine))}</b> tranchera.` : ' Sans choix de ta part, personne ne sera exécuté.');
      cibleClic = (id) => envoyer({ type: 'departage', target: id });
      contenu.push(puces(a.targets, cibleClic, a.mine ? [a.mine] : []));
    } else if (k === 'election' || k === 'vote') {
      titre = k === 'election' ? '🎖 Vote pour le Maire' : '⚖ Qui exécuter ?';
      const nb = S.nb_votes ?? S.votes.length, vivants = S.players.filter((p) => p.alive && !p.spectator).length;
      const secret = k === 'vote' && S.settings.vote_secret;
      info = `${nb}/${vivants} votes. ` + (secret ? '🤐 Vote secret : les bulletins seront dépouillés à la fin. ' : '') + (a.mine ? `Tu votes contre <b>${esc(nomDe(a.mine))}</b>.` : 'Clique sur un villageois.')
        + (k === 'vote' && S.captain === meId ? ' Ta voix de Maire compte double.' : '')
        + (a.indice ? `<br>🧠 Ton intuition : <b>${esc(nomDe(a.indice.cible))}</b>, en tête des votes, ${a.indice.village ? '<b style="color:#7fd18a">est du camp du village</b>' : '<b style="color:#ff8a7a">n\'est pas du camp du village</b>'}.` : '');
      cibleClic = (id) => envoyer({ type: 'vote', target: id === a.mine ? null : id });
      contenu.push(puces(a.targets, cibleClic, a.mine ? [a.mine] : []));
    } else if (k === 'guetter') {
      titre = '🪟 Les loups rôdent dans Winton…';
      if (a.done) info = 'Tu as guetté cette nuit. Ce que tu as vu est noté dans ton carnet.';
      else {
        info = 'Tu peux guetter à ta fenêtre pour apercevoir une silhouette… mais elle pourrait te voir aussi (1 chance sur 4).';
        const b = el('button', 'principal', '👁 Guetter à la fenêtre');
        b.onclick = () => envoyer({ type: 'guetter' });
        const bx = el('div', 'boutons'); bx.append(b); contenu.push(bx);
      }
    } else if (k === 'debat') {
      // panneau réduit : on doit voir la place pendant qu'on se promène
      box.classList.add('compact');
      const prets = S.players.filter((p) => p.ready).length, vivants = S.players.filter((p) => p.alive && !p.spectator).length;
      titre = `🗣 Débat · ${prets}/${vivants} assis`;
      info = '<b>Flèches</b>/ZQSD : marcher · <b>Espace</b> : s\'asseoir · 🤫 <b>Chuchoter</b> : à portée seulement';
      const r = Village.monRondin();
      const b = el('button', a.ready ? 'actif' : 'principal', a.ready ? '🚶 Me lever' : "🪵 M'asseoir");
      b.title = a.ready ? 'Se lever et se promener' : "S'asseoir sur mon rondin : le vote commence quand tout le monde est assis";
      b.disabled = !a.ready && r && !r.libre;
      b.onclick = () => {
        if (a.ready) { const m = S.players.find((p) => p.id === meId); Village.aller((m?.pos?.[0] ?? r.x) * 0.8, (m?.pos?.[1] ?? r.y) * 0.8, null); }
        else if (r) Village.aller(r.x, r.y, r.siege);
        b.blur();
      };
      const bx = el('div', 'boutons'); bx.append(b); contenu.push(bx);
    }
  }
  box.append(el('div', 'titre', titre));
  if (info) box.append(el('div', 'info', info));
  contenu.forEach((c) => box.append(c));
}

// ================================================================= scène

function rendreScene() {
  const m = moi();
  const enJeu = enPartie();
  const liste = S.players.map((p) => ({
    ...p,
    inGame: enJeu && !p.spectator,
    spectator: enJeu ? p.spectator : (p.host && !S.settings.hote_joue && false),
    captain: S.captain === p.id,
  }));
  Village.setPlayers(liste, meId);
  Village.setNight(PHASES[S.phase]?.nuit ?? true);
  Village.setPhase(S.phase);
  Village.setMovable(S.phase === 'debat' && !!m && m.alive && !m.spectator);
  const moods = { loups: 'loups', voyante: 'voyante', sorciere: 'sorciere', amoureux: 'amoureux', cupidon: 'cupidon' };
  Village.setMood(moods[S.phase] || 'normal');

  // cibles cliquables
  const a = S.action;
  let cibles = [], choisis = [];
  if (a && cibleClic) {
    if (a.kind === 'sorciere') { if (choixSorciere.mode) cibles = a.targets; if (choixSorciere.kill) choisis = [choixSorciere.kill]; }
    else cibles = a.targets || [];
    if (a.kind === 'cupidon' || a.kind === 'flute') choisis = choixCupidon;
    if (a.mine) choisis = [a.mine];
    if (a.kind === 'loups') { const mien = a.votes.find(([w]) => w === meId)?.[1]; if (mien) choisis = [mien]; }
  }
  if (a && a.kind === 'sorciere' && choixSorciere.kill) choisis = [choixSorciere.kill];
  Village.setTargets(cibles, choisis);

  // flèches de vote
  const lignes = [], compte = new Map();
  if (S.phase === 'depouillement') {
    for (const [v, t] of bulletinsLus()) {
      lignes.push([v, t, v === meId ? 'rgba(255,217,138,0.9)' : 'rgba(255,120,90,0.55)']);
      compte.set(t, (compte.get(t) || 0) + (S.captain === v ? 2 : 1));
    }
  } else if (S.votes.length) {
    for (const [v, t] of S.votes) {
      lignes.push([v, t, v === meId ? 'rgba(255,217,138,0.9)' : 'rgba(255,120,90,0.55)']);
      compte.set(t, (compte.get(t) || 0) + (['vote', 'departage'].includes(S.phase) && S.captain === v ? 2 : 1));
    }
  } else if (a && a.kind === 'loups') {
    for (const [w, t] of a.votes) { lignes.push([w, t, 'rgba(255,40,30,0.8)']); compte.set(t, (compte.get(t) || 0) + 1); }
  } else if (a && a.kind === 'petite_fille' && a.spying) {
    for (const t of a.cibles) compte.set(t, (compte.get(t) || 0) + 1);
  }
  Village.setVotes(lignes, compte);
}

function majFocus() {
  const l = $('#lobby').classList.contains('hidden') ? 0 : $('#lobby').getBoundingClientRect().right;
  const sd = $('#side');
  const r = sd.classList.contains('hidden') || innerWidth <= 900 ? innerWidth : sd.getBoundingClientRect().left;
  Village.setFocus(l, r);
}
window.addEventListener('resize', majFocus);

// ================================================================= fin de partie

function montrerFin() {
  if (!S || S.phase !== 'fin') return;
  const w = S.winners || { camp: 'personne', ids: [] };
  const titres = {
    village: ['🏆 Victoire du village !', 'Les loups ont été démasqués. Winton peut enfin dormir en paix.'],
    loups: ['🐺 Victoire des Loups-Garous !', 'La meute a dévoré tout le village…'],
    ange: ['😇 Victoire de l\'Ange !', 'Exécuté au premier vote, il rejoint le ciel en riant de vous tous.'],
    flute: ['🎶 Victoire du Joueur de Flûte !', 'Tout le village danse au son de sa flûte, envoûté pour toujours.'],
    loup_blanc: ['🤍 Victoire du Loup Blanc !', 'Il a trahi sa meute et dévoré tout le monde : seul survivant, il hurle à la lune.'],
    amoureux: ['💘 Victoire des amoureux !', 'Contre vents et marées, leur amour a triomphé.'],
    personne: ['🕯 Personne ne survit…', 'Le village n\'est plus que cendres.'],
  };
  const [t, d] = titres[w.camp] || titres.personne;
  const box = $('#finBoite');
  const gagne = w.ids.includes(meId);
  box.innerHTML = `<h1>${t}</h1><p>${d}</p><p style="color:var(--or)">${moi() && !moi().spectator ? (gagne ? '✨ Tu as gagné !' : 'Tu as perdu…') : ''}</p>`;
  const grille = el('div', 'fin-joueurs');
  for (const p of S.players.filter((p) => !p.spectator)) {
    const r = ROLES[p.role] || { emoji: '?', nom: '?' };
    grille.append(el('div', 'fin-joueur' + (w.ids.includes(p.id) ? ' gagne' : '') + (p.alive ? '' : ' mort'),
      `<span style="font-size:22px">${r.emoji}</span><span><b>${esc(p.name)}</b>${p.lover ? ' 💘' : ''}<br><small>${r.nom}${p.alive ? '' : ' ✝'}</small></span>`));
  }
  box.append(grille);
  // le récit de la partie, à lire et à partager
  if (S.chronique?.length) {
    const ch = el('div', 'chronique');
    ch.append(el('h3', '', '📜 La chronique de Winton'));
    S.chronique.forEach((l) => ch.append(el('p', '', esc(l))));
    const copie = el('button', '', '📋 Copier le récit');
    copie.onclick = () => {
      const texte = '📜 La chronique de Winton\n\n' + S.chronique.join('\n\n');
      navigator.clipboard.writeText(texte).then(() => toast('Récit copié : colle-le où tu veux !', true), () => toast('Impossible de copier le récit.'));
    };
    ch.append(copie);
    box.append(ch);
  }
  // objectifs : la partie compte pour la progression du joueur
  const m = moi();
  if (partie && !partie.comptee && m && !m.spectator && m.role) {
    partie.comptee = true;
    const nouveaux = enregistrerPartie({ roleInitial: partie.roleInitial, role: m.role, alive: m.alive, lover: m.lover, gagne, camp: w.camp });
    for (const o of nouveaux) {
      box.append(el('div', 'obj-nouveau', `🏆 Objectif accompli : <b>${esc(o.titre)}</b> — tu débloques <b>${esc(nomSkin(o.skin))}</b> !`));
    }
  }
  const bx = el('div', 'boutons'); bx.style.cssText = 'display:flex;gap:8px;justify-content:center';
  const f = el('button', '', 'Fermer'); f.onclick = () => $('#fin').classList.add('hidden'); bx.append(f);
  if (moi()?.host) { const b = el('button', 'principal', '🔄 Nouvelle partie'); b.onclick = () => envoyer({ type: 'lobby' }); bx.append(b); }
  box.append(bx);
  $('#fin').classList.remove('hidden');
}

// ================================================================= création du personnage

const apercu = $('#apercu').getContext('2d');
function boucleApercu(t) {
  if (!$('#accueil').classList.contains('hidden')) {
    apercu.clearRect(0, 0, 240, 280);
    apercu.save(); apercu.translate(120, 250); apercu.scale(2.9, 2.9);
    drawAvatar(apercu, profil.avatar, { t: t / 1000, seed: 1.3, parle: Math.sin(t / 900) > 0.7 });
    apercu.restore();
  }
  requestAnimationFrame(boucleApercu);
}
requestAnimationFrame(boucleApercu);

function rendreOptions() {
  const box = $('#options');
  box.innerHTML = '';
  profil.avatar = accorderAvatar(Object.assign({}, AVATAR_DEFAUT, profil.avatar));
  const genre = profil.avatar.genre;
  // homme ou femme : les listes et le dessin s'y accordent
  const choixGenre = el('div', 'opt-genre');
  for (const [val, lab] of AVATAR.genre) {
    const b = el('button', val === genre ? 'actif' : '', (val === 'femme' ? '♀ ' : '♂ ') + lab); b.type = 'button';
    b.onclick = (e) => { e.preventDefault(); profil.avatar.genre = val; accorderAvatar(profil.avatar); rendreOptions(); };
    choixGenre.append(b);
  }
  box.append(choixGenre);
  for (const [titre, champs] of CATEGORIES_AVATAR) {
    const g = el('fieldset', 'opt-categorie');
    g.append(el('legend', '', genre === 'femme' ? titre.replace('Cheveux et barbe', 'Cheveux') : titre));
    for (const [k, labelBase, couleur] of champs) {
      if (k === 'barbe' && genre === 'femme') continue;
      const label = LIBELLES_GENRE[genre]?.[k] || labelBase;
      const liste = optionsAvatar(k, genre);
      const ligne = el('label', 'opt-ligne');
      ligne.append(el('span', 'opt-nom', label));
      const sel = el('select');
      for (const [val, lab] of liste) {
        const o = el('option', '', esc(lab)); o.value = val;
        if (couleur) { o.style.background = val; o.style.color = clair(val) ? '#1b120c' : '#f4e6c8'; }
        if (!skinDebloque(k, val)) { o.disabled = true; o.textContent = '🔒 ' + lab; o.title = objectifDuSkin(k, val).desc; }
        sel.append(o);
      }
      sel.value = profil.avatar[k];
      if (sel.selectedIndex < 0 || sel.options[sel.selectedIndex].disabled) { sel.selectedIndex = 0; profil.avatar[k] = sel.value; }
      const pastille = el('span', 'opt-pastille');
      const maj = () => { profil.avatar[k] = sel.value; if (couleur) pastille.style.background = sel.value; };
      sel.onchange = maj;
      const fleche = (d) => {
        const b = el('button', 'opt-fleche', d < 0 ? '◀' : '▶'); b.type = 'button';
        b.title = d < 0 ? 'Précédent' : 'Suivant';
        b.onclick = (e) => {
          e.preventDefault();
          let i = sel.selectedIndex;
          do { i = (i + d + liste.length) % liste.length; } while (sel.options[i].disabled && i !== sel.selectedIndex);
          sel.selectedIndex = i; maj();
        };
        return b;
      };
      if (couleur) { pastille.style.background = sel.value; ligne.append(pastille); }
      ligne.append(fleche(-1), sel, fleche(1));
      g.append(ligne);
    }
    box.append(g);
  }
}

function clair(hex) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140;
}

function ouvrirCreation(edition) {
  editionSeule = edition;
  $('#accueil').classList.remove('hidden');
  $('#nom').value = profil.nom || '';
  $('#nom').disabled = edition;
  $('#lblHote').classList.toggle('hidden', edition);
  $('#mdp').classList.toggle('hidden', edition || !$('#chkHote').checked);
  if (window.__lgHote) {
    // fenêtre de jeu de l'hôte (lancée depuis Winton) : il est reconnu sans saisir le mot de passe
    $('#chkHote').checked = true; $('#mdp').value = window.__lgHote;
    $('#lblHote').classList.add('hidden'); $('#mdp').classList.add('hidden');
  }
  $('#bEntrer').textContent = edition ? 'Enregistrer' : 'Entrer dans le village';
  $('#erreurJoin').textContent = '';
  rendreOptions();
}

$('#bHasard').onclick = () => { profil.avatar = avatarAleatoire(); rendreOptions(); };
$('#bObjectifs').onclick = () => ouvrirObjectifs();
$('#bFermerObjectifs').onclick = () => $('#objectifs').classList.add('hidden');
$('#chkHote').onchange = () => $('#mdp').classList.toggle('hidden', !$('#chkHote').checked);
$('#formJoin').onsubmit = (e) => {
  e.preventDefault();
  Sound.start();
  if (!editionSeule) profil.nom = $('#nom').value.trim();
  localStorage.setItem('lg-profil', JSON.stringify(profil));
  if (editionSeule) {
    envoyer({ type: 'profile', avatar: profil.avatar });
    $('#accueil').classList.add('hidden');
  } else {
    envoyer({ type: 'join', name: profil.nom, avatar: profil.avatar, password: $('#chkHote').checked ? $('#mdp').value : '' });
  }
};
$('#accueil').addEventListener('click', (e) => { if (e.target.id === 'accueil' && editionSeule) $('#accueil').classList.add('hidden'); });

// ================================================================= boutons du bandeau

$('#bPerso').onclick = () => {
  if (S && S.phase !== 'lobby') return toast('On ne change pas de tenue en pleine partie : attends le retour sur la place.');
  ouvrirCreation(true);
};
$('#bSon').onclick = () => { Sound.start(); Sound.toggle(); rendreBandeau(); };
{
  const r = $('#volMusique input');
  r.value = Math.round(Sound.musique * 100);
  r.oninput = () => { Sound.start(); Sound.setMusique(r.value / 100); };
  r.onchange = () => r.blur(); // les flèches restent au déplacement
}
$('#bPasser').onclick = () => envoyer({ type: 'skip' });
$('#bArreter').onclick = () => { if (confirm('Arrêter la partie et revenir sur la place du village ?')) envoyer({ type: 'lobby' }); };
$('#bHote').onclick = () => {
  const mdp = prompt("Mot de passe de l'hôte :");
  if (mdp) envoyer({ type: 'host_login', password: mdp });
};
$('#bInviter').onclick = () => {
  const l = S?.links || {};
  const box = $('#liens');
  box.innerHTML = '';
  const ajouter = (titre, url) => {
    const d = el('div', 'lien', `<span>${titre}</span>`);
    const i = el('input'); i.value = url; i.readOnly = true;
    const b = el('button', '', '📋 Copier');
    b.onclick = () => { navigator.clipboard?.writeText(url); i.select(); b.textContent = '✔ Copié'; };
    d.append(i, b); box.append(d);
  };
  if (l.tunnel) ajouter('🌍 Internet', l.tunnel);
  else box.append(el('p', 'attente', '🌍 Lien Internet : en cours d\'ouverture (ou désactivé dans config.json)…'));
  (l.lan || []).forEach((u) => ajouter('🏠 Même Wi-Fi', u));
  ajouter('💻 Ce PC', location.origin);
  $('#invite').classList.remove('hidden');
};
document.querySelectorAll('.modal .fermer').forEach((b) => { b.onclick = () => b.closest('.modal').classList.add('hidden'); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { $('#invite').classList.add('hidden'); $('#fin').classList.add('hidden'); if (editionSeule) $('#accueil').classList.add('hidden'); }
});

// ================================================================= divers

let toastT = null;
function toast(txt, info = false) {
  const t = $('#toast');
  t.textContent = txt; t.className = 'vu' + (info ? ' info' : '');
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3500);
}

Village.init($('#scene'));
connecter();
document.addEventListener('pointerdown', () => Sound.start());
