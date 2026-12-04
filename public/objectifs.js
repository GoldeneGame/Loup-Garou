'use strict';
/* Objectifs à accomplir au fil des parties ; chacun débloque un skin pour son personnage.
   La progression est gardée par le navigateur du joueur : elle le suit d'une partie à l'autre,
   quel que soit l'hôte. */

const OBJECTIFS = [
  { id: 'veteran', titre: 'Vétéran de Cendreval', desc: 'Jouer 10 parties', max: 10, val: (s) => s.parties, skin: ['tenue', 'royale'] },
  { id: 'fleau', titre: 'Fléau du village', desc: 'Gagner 3 parties dans le camp des loups', max: 3, val: (s) => s.victoiresLoups, skin: ['chapeau', 'masque_loup'] },
  { id: 'sauveur', titre: 'Sauveur de Cendreval', desc: 'Gagner 3 parties dans le camp du village', max: 3, val: (s) => s.victoiresVillage, skin: ['chapeau', 'laurier'] },
  { id: 'survivant', titre: 'Increvable', desc: 'Être encore en vie à la fin de 5 parties', max: 5, val: (s) => s.survies, skin: ['compagnon', 'feufollet'] },
  { id: 'ame', titre: 'Âme errante', desc: 'Mourir 8 fois', max: 8, val: (s) => s.morts, skin: ['accessoire', 'faux'] },
  { id: 'polyvalent', titre: 'Mille visages', desc: 'Jouer 6 rôles différents', max: 6, val: (s) => Object.keys(s.roles).length, skin: ['accessoire', 'boule'] },
  { id: 'solitaire', titre: 'Seul contre tous', desc: 'Gagner une partie en solitaire (Loup Blanc, Ange ou Joueur de Flûte)', max: 1, val: (s) => s.victoiresSolo, skin: ['chapeau', 'aureole'] },
  { id: 'coeur', titre: 'Cœur tendre', desc: 'Être amoureux·se dans 2 parties', max: 2, val: (s) => s.amoureux, skin: ['compagnon', 'colombe'] },
  { id: 'meute', titre: 'Enfant de la meute', desc: 'Jouer 4 parties dans la peau d\'un loup', max: 4, val: (s) => s.loupsJoues, skin: ['compagnon', 'louveteau'] },
];

function statsVides() {
  return { parties: 0, victoires: 0, victoiresLoups: 0, victoiresVillage: 0, victoiresSolo: 0, survies: 0, morts: 0, amoureux: 0, loupsJoues: 0, roles: {} };
}
function lireStats() {
  try { return Object.assign(statsVides(), JSON.parse(localStorage.getItem('lg-stats') || '{}')); } catch { return statsVides(); }
}
function objectifAtteint(o, s = lireStats()) { return o.val(s) >= o.max; }

/** Un skin verrouillé n'est utilisable qu'une fois son objectif accompli. */
function skinDebloque(cle, val) {
  const o = OBJECTIFS.find((x) => x.skin[0] === cle && x.skin[1] === val);
  return !o || objectifAtteint(o);
}
function objectifDuSkin(cle, val) { return OBJECTIFS.find((x) => x.skin[0] === cle && x.skin[1] === val); }
function nomSkin([cle, val]) { return (AVATAR[cle].find(([v]) => v === val) || [val, val])[1]; }

/**
 * Fin de partie : met à jour la progression. Renvoie les objectifs accomplis à l'instant.
 * info : { roleInitial, role, alive, lover, gagne, camp }
 */
function enregistrerPartie(info) {
  const s = lireStats();
  const avant = OBJECTIFS.filter((o) => objectifAtteint(o, s)).map((o) => o.id);
  s.parties++;
  if (info.gagne) {
    s.victoires++;
    if (info.camp === 'loups') s.victoiresLoups++;
    else if (info.camp === 'village') s.victoiresVillage++;
    else if (['loup_blanc', 'ange', 'flute'].includes(info.camp)) s.victoiresSolo++;
  }
  if (info.alive) s.survies++; else s.morts++;
  if (info.lover) s.amoureux++;
  for (const r of new Set([info.roleInitial, info.role].filter(Boolean))) s.roles[r] = (s.roles[r] || 0) + 1;
  if (estLoup(info.role) || estLoup(info.roleInitial)) s.loupsJoues++;
  localStorage.setItem('lg-stats', JSON.stringify(s));
  return OBJECTIFS.filter((o) => objectifAtteint(o, s) && !avant.includes(o.id));
}

/** Fenêtre des objectifs : progression et récompenses. */
function ouvrirObjectifs() {
  const s = lireStats();
  const box = document.getElementById('objectifsListe');
  const faits = OBJECTIFS.filter((o) => objectifAtteint(o, s)).length;
  box.innerHTML = `<p class="obj-bilan">${faits} / ${OBJECTIFS.length} objectifs accomplis · ${s.parties} partie${s.parties > 1 ? 's' : ''} jouée${s.parties > 1 ? 's' : ''}</p>`;
  for (const o of OBJECTIFS) {
    const v = Math.min(o.max, o.val(s)), ok = v >= o.max;
    const d = document.createElement('div');
    d.className = 'objectif' + (ok ? ' fait' : '');
    const c = document.createElement('canvas'); c.width = 70; c.height = 80;
    d.append(c);
    const t = document.createElement('div');
    t.className = 'obj-texte';
    t.innerHTML = `<b>${ok ? '🏆' : '🔒'} ${o.titre}</b><small>${o.desc}</small>
      <div class="obj-barre"><span style="width:${(v / o.max) * 100}%"></span></div>
      <small class="obj-rec">${v} / ${o.max} — récompense : <b>${nomSkin(o.skin)}</b>${ok ? ' (débloqué)' : ''}</small>`;
    d.append(t);
    box.append(d);
    // aperçu du skin sur un villageois
    const g = c.getContext('2d');
    g.translate(35, 72); g.scale(0.85, 0.85);
    if (!ok) g.globalAlpha = 0.45;
    const av = { ...AVATAR_DEFAUT, peau: '#d9a07a', [o.skin[0]]: o.skin[1] };
    if (o.skin[0] === 'compagnon') { g.translate(12, 0); }
    drawAvatar(g, av, { t: 1.2, seed: 1 });
  }
  document.getElementById('objectifs').classList.remove('hidden');
}
