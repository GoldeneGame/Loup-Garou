'use strict';
/* Personnages des joueurs : petits villageois dessinés au canvas, entièrement personnalisables,
   et vivants (respiration, balancement, clignement des yeux, bouche qui parle, cape qui ondule,
   compagnon animal qui bouge à leurs pieds ou sur leur épaule). */

/** Choix possibles : [valeur, libellé]. Les catégories servent au panneau de création. */
const AVATAR = {
  genre: [['homme', 'Homme'], ['femme', 'Femme']],
  peau: [
    ['#f7dcc8', 'Porcelaine'], ['#f0c9a8', 'Clair'], ['#eab79a', 'Rosé'], ['#d9a07a', 'Doré'], ['#c48a5e', 'Hâlé'],
    ['#a8704a', 'Cuivré'], ['#8d5a3b', 'Brun'], ['#5e3b26', 'Ébène'], ['#a9b98f', 'Verdâtre (troll)'], ['#b4bfd8', 'Bleuté (spectre)'],
  ],
  yeux: [
    ['#3b2a1a', 'Marron'], ['#7a5230', 'Noisette'], ['#2f5d8a', 'Bleu'], ['#6fa8d8', 'Bleu glacier'], ['#3c7a3c', 'Vert'],
    ['#6d6d6d', 'Gris'], ['#c08a2a', 'Ambre'], ['#7a4aa8', 'Violet'], ['#b02a2a', 'Rouge'],
  ],
  expression: [['souriant', 'Souriant'], ['neutre', 'Neutre'], ['malicieux', 'Malicieux'], ['surpris', 'Surpris'], ['grognon', 'Grognon'], ['triste', 'Triste']],
  visage: [
    ['aucun', 'Aucun'], ['rousseur', 'Taches de rousseur'], ['cicatrice', 'Cicatrice'], ['cacheoeil', 'Cache-œil'],
    ['lunettes', 'Lunettes'], ['peinture', 'Peinture de guerre'], ['grain', 'Grain de beauté'], ['joues', 'Joues roses'],
  ],
  cheveux: [
    ['chauve', 'Chauve'], ['rase', 'Rasé'], ['court', 'Court'], ['herisse', 'Hérissé'], ['crete', 'Crête'], ['boucles', 'Bouclé'],
    ['afro', 'Afro'], ['carre', 'Carré'], ['meche', 'Mèche'], ['long', 'Long'], ['queue', 'Queue de cheval'],
    ['couettes', 'Couettes'], ['chignon', 'Chignon'], ['tresses', 'Tresses'],
  ],
  couleurCheveux: [
    ['#1d1611', 'Noir'], ['#4a2e1b', 'Brun foncé'], ['#7b4a26', 'Châtain'], ['#8a3f22', 'Auburn'], ['#c2531e', 'Roux'],
    ['#b5893f', 'Blond foncé'], ['#e3bd62', 'Blond'], ['#efe0b0', 'Blond platine'], ['#9a958c', 'Gris'], ['#ece8e0', 'Blanc'],
    ['#3b4f8a', 'Bleu nuit'], ['#4f7a3a', 'Vert mousse'], ['#d46a9a', 'Rose'], ['#6b4a9a', 'Violet'],
  ],
  barbe: [
    ['aucune', 'Aucune'], ['moustache', 'Moustache'], ['bouc', 'Bouc'], ['favoris', 'Favoris'], ['collier', 'Collier'],
    ['courte', 'Courte'], ['longue', 'Longue'], ['tressee', 'Tressée'],
  ],
  tenue: [
    ['tunique', 'Tunique'], ['gilet', 'Chemise et gilet'], ['tablier', 'Tablier'], ['haillons', 'Haillons'], ['robe', 'Robe'],
    ['corsage', 'Corsage lacé'], ['dame', 'Robe de dame'],
    ['manteau', 'Manteau'], ['cape', 'Cape'], ['noble', 'Pourpoint de noble'], ['bure', 'Bure de moine'],
    ['mage', 'Robe de mage'], ['armure', 'Armure'], ['royale', 'Manteau royal'],
  ],
  couleurTenue: [
    ['#7a2e2a', 'Bordeaux'], ['#a8302a', 'Rouge'], ['#a8553a', 'Orange brûlé'], ['#8a6a2e', 'Ocre'], ['#b8952e', 'Moutarde'],
    ['#2f5d3a', 'Vert sapin'], ['#5d6b2e', 'Vert olive'], ['#2e4a7a', 'Bleu roi'], ['#4a7fb0', 'Bleu ciel'], ['#2e6f74', 'Sarcelle'],
    ['#6b4a8a', 'Violet'], ['#5a2e4a', 'Prune'], ['#b0607a', 'Rose'], ['#b08a5a', 'Beige'], ['#5c3d25', 'Brun'],
    ['#4a4a4a', 'Gris'], ['#232025', 'Noir'], ['#d8d0bc', 'Blanc cassé'],
  ],
  couleurBas: [
    ['#3a2a20', 'Brun foncé'], ['#1e1a1c', 'Noir'], ['#4d4a48', 'Gris'], ['#8a7458', 'Beige'], ['#33452e', 'Vert'],
    ['#2c3550', 'Bleu'], ['#5a2220', 'Rouge'],
  ],
  chapeau: [
    ['aucun', 'Aucun'], ['capuche', 'Capuche'], ['paille', 'Chapeau de paille'], ['bonnet', 'Bonnet'], ['beret', 'Béret'],
    ['coiffe', 'Coiffe de lin'], ['diademe', 'Diadème'],
    ['bandana', 'Bandana'], ['fleurs', 'Couronne de fleurs'], ['plume', 'Chaperon à plume'], ['tricorne', 'Tricorne'],
    ['haut', 'Haut-de-forme'], ['toque', 'Toque de cuisinier'], ['pointu', 'Chapeau pointu'], ['couronne', 'Couronne'],
    ['casque', 'Casque'], ['viking', 'Casque à cornes'], ['laurier', 'Couronne de laurier'], ['masque_loup', 'Masque de loup'], ['aureole', 'Auréole'],
  ],
  accessoire: [
    ['aucun', 'Rien'], ['lanterne', 'Lanterne'], ['torche', 'Torche'], ['bougie', 'Bougie'], ['fourche', 'Fourche'],
    ['baton', 'Bâton'], ['hache', 'Hache'], ['epee', 'Épée'], ['arc', 'Arc'], ['panier', 'Panier'], ['bouquet', 'Bouquet'],
    ['chope', 'Chope'], ['luth', 'Luth'], ['sac', 'Bourse'], ['livre', 'Grimoire'], ['baguette', 'Baguette magique'], ['crane', 'Crâne'],
    ['boule', 'Boule de cristal'], ['faux', 'Faux de la Mort'],
  ],
  compagnon: [
    ['aucun', 'Aucun'], ['chat', 'Chat noir'], ['chien', 'Chien'], ['poule', 'Poule'], ['crapaud', 'Crapaud'],
    ['corbeau', 'Corbeau (épaule)'], ['chouette', 'Chouette (épaule)'], ['colombe', 'Colombe (épaule)'],
    ['louveteau', 'Louveteau'], ['feufollet', 'Feu follet'],
  ],
};

/** Panneau de création : catégories → [clé, libellé, couleur ?]. */
const CATEGORIES_AVATAR = [
  ['👤 Visage', [['peau', 'Peau', true], ['yeux', 'Yeux', true], ['expression', 'Expression'], ['visage', 'Détail du visage']]],
  ['💇 Cheveux et barbe', [['cheveux', 'Coiffure'], ['couleurCheveux', 'Couleur', true], ['barbe', 'Barbe']]],
  ['👕 Tenue', [['tenue', 'Vêtement'], ['couleurTenue', 'Couleur', true], ['couleurBas', 'Pantalon', true], ['chapeau', 'Couvre-chef']]],
  ['🎒 Équipement', [['accessoire', 'À la main'], ['compagnon', 'Compagnon']]],
];

/** Ce qui ne va qu'à un genre : absent des listes de l'autre. */
const PROPRE_A = {
  homme: { cheveux: ['chauve'], barbe: ['moustache', 'bouc', 'favoris', 'collier', 'courte', 'longue', 'tressee'], tenue: ['noble'] },
  femme: { cheveux: ['couettes'], tenue: ['corsage', 'dame'], chapeau: ['coiffe', 'diademe'] },
};
/** Libellés qui changent avec le genre. */
const LIBELLES_GENRE = { femme: { couleurBas: 'Jupe' }, homme: { couleurBas: 'Pantalon' } };

/** Les choix permis pour ce genre. */
function optionsAvatar(k, genre) {
  const autre = genre === 'femme' ? 'homme' : 'femme';
  const exclus = PROPRE_A[autre][k] || [];
  return AVATAR[k].filter(([v]) => !exclus.includes(v));
}
/** Remplace ce qui ne va pas au genre choisi (ex. une barbe quand on passe en femme). */
function accorderAvatar(av) {
  const g = av.genre === 'femme' ? 'femme' : 'homme';
  av.genre = g;
  for (const k of Object.keys(AVATAR)) {
    const ok = optionsAvatar(k, g);
    if (!ok.some(([v]) => v === av[k])) av[k] = k === 'barbe' ? 'aucune' : ok.some(([v]) => v === AVATAR_DEFAUT[k]) ? AVATAR_DEFAUT[k] : ok[0][0];
  }
  return av;
}

const AVATAR_DEFAUT = {
  genre: 'homme', peau: '#eec1a0', yeux: '#3b2a1a', expression: 'souriant', visage: 'aucun', cheveux: 'court', couleurCheveux: '#4a2e1b',
  barbe: 'aucune', tenue: 'tunique', couleurTenue: '#7a2e2a', couleurBas: '#3a2a20', chapeau: 'aucun', accessoire: 'aucun', compagnon: 'aucun',
};

function avatarAleatoire() {
  const libre = (k, v) => typeof skinDebloque !== 'function' || skinDebloque(k, v);
  const genre = Math.random() < 0.5 ? 'femme' : 'homme';
  const pick = (k) => { const a = optionsAvatar(k, genre).filter(([v]) => libre(k, v)); return a[Math.floor(Math.random() * a.length)][0]; };
  const parfois = (k, p, rien) => (Math.random() < p ? pick(k) : rien);
  const av = {};
  for (const k of Object.keys(AVATAR)) av[k] = pick(k);
  av.genre = genre;
  av.peau = AVATAR.peau[Math.floor(Math.random() * 8)][0]; // teintes humaines le plus souvent
  av.barbe = genre === 'homme' ? parfois('barbe', 0.4, 'aucune') : 'aucune';
  av.chapeau = parfois('chapeau', 0.65, 'aucun');
  av.visage = parfois('visage', 0.35, 'aucun');
  av.compagnon = parfois('compagnon', 0.4, 'aucun');
  av.expression = parfois('expression', 0.5, 'souriant');
  return av;
}

function shade(hex, f) {
  const n = parseInt((hex || '#888888').slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

const LONGS = ['robe', 'bure', 'mage', 'dame'];

/**
 * Sous un couvre-chef, les cheveux s'arrêtent à son bord : rien ne doit dépasser au-dessus.
 * Valeur = hauteur du bord par rapport au centre de la tête (on garde les cheveux plus bas).
 */
const BORD_CHAPEAU = {
  paille: -8, bonnet: -5, beret: -6, bandana: -5, plume: -6, tricorne: -7, haut: -8, toque: -7,
  pointu: -8, casque: -5, viking: -6, masque_loup: -6, coiffe: -4,
};
function sousLeChapeau(ctx, chapeau, hy, dessin) {
  const bord = BORD_CHAPEAU[chapeau];
  if (bord == null) return dessin();
  ctx.save();
  ctx.beginPath(); ctx.rect(-80, hy + bord, 160, 200); ctx.clip();
  dessin();
  ctx.restore();
}

/**
 * Dessine un personnage, les pieds en (0,0). Hauteur ≈ 70 unités.
 * o : { t (secondes), seed, parle (bool), regard (-1..1), marche (0..1) }
 */
function drawAvatar(ctx, av, o = {}) {
  const a = Object.assign({}, AVATAR_DEFAUT, av || {});
  const t = o.t || 0, seed = o.seed || 0;
  const souffle = Math.sin(t * 2.3 + seed) * 0.9;
  const sway = Math.sin(t * 0.9 + seed * 1.7) * 0.035;
  const regard = o.regard || 0;
  const peau = a.peau, tenue = a.couleurTenue, tenueSombre = shade(tenue, -0.35), cheveux = a.couleurCheveux;
  const chemise = '#e9e2d0';

  // ombre au sol
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.rotate(sway);
  const hy = -50 - souffle * 0.6; // centre de la tête
  const by = -38 - souffle * 0.5; // haut du corps

  // --- dans le dos : cape, capuche, cheveux longs
  if (a.tenue === 'cape' || a.chapeau === 'capuche' || a.tenue === 'mage' || a.tenue === 'royale') {
    const w = Math.sin(t * 2.6 + seed) * 2.5;
    ctx.fillStyle = a.tenue === 'cape' || a.tenue === 'mage' || a.tenue === 'royale' ? tenueSombre : shade(tenue, -0.45);
    ctx.beginPath();
    ctx.moveTo(-11, -38); ctx.quadraticCurveTo(-19 - w, -18, -17 - w, -3);
    ctx.quadraticCurveTo(0, 1 + w * 0.3, 17 + w * 0.6, -3);
    ctx.quadraticCurveTo(19 + w * 0.4, -20, 11, -38); ctx.closePath(); ctx.fill();
  }
  if (a.tenue === 'bure') { // capuche rabattue dans le dos
    ctx.fillStyle = shade(tenue, -0.25);
    ctx.beginPath(); ctx.ellipse(0, by + 1, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (a.chapeau !== 'capuche') sousLeChapeau(ctx, a.chapeau, hy, () => {
    ctx.fillStyle = cheveux;
    if (a.cheveux === 'long' || a.cheveux === 'meche') { rr(ctx, -13, hy - 4, 26, a.cheveux === 'long' ? 26 : 18, 8); ctx.fill(); }
    if (a.cheveux === 'carre') { rr(ctx, -15, hy - 8, 30, 20, 9); ctx.fill(); }
    if (a.cheveux === 'afro') { ctx.beginPath(); ctx.arc(0, hy - 6, 19, 0, Math.PI * 2); ctx.fill(); }
    if (a.cheveux === 'queue') {
      const q = Math.sin(t * 3 + seed) * 2;
      ctx.beginPath(); ctx.ellipse(12 + q, hy + 6, 4, 11, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    if (a.cheveux === 'tresses') {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(s * 12, hy + 4 + i * 5.5, 3.4 - i * 0.3, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    if (a.cheveux === 'couettes') {
      const q = Math.sin(t * 3.2 + seed) * 1.5;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(s * (17 + q * s * 0.3), hy + 2 + q, 5, 9, s * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  });

  // --- jambes (ou jupe)
  const femme = a.genre === 'femme';
  const pas = (o.marche || 0) * Math.sin(t * 10);
  ctx.fillStyle = a.couleurBas;
  if (!LONGS.includes(a.tenue)) {
    if (femme) {
      const v = Math.sin(t * 1.7 + seed) * 0.8 + pas * 1.5;
      ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(10, -20);
      ctx.quadraticCurveTo(13 + v, -10, 14 + v, -3); ctx.quadraticCurveTo(0, -1, -14 + v, -3);
      ctx.quadraticCurveTo(-13 + v, -10, -10, -20); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath(); ctx.moveTo(3, -20); ctx.lineTo(10, -20); ctx.quadraticCurveTo(13 + v, -10, 14 + v, -3); ctx.lineTo(6 + v, -2.5); ctx.fill();
    } else {
      rr(ctx, -8, -16, 6.5, 14 + pas * 2, 2); ctx.fill();
      rr(ctx, 1.5, -16, 6.5, 14 - pas * 2, 2); ctx.fill();
    }
  }
  ctx.fillStyle = '#24170f';
  rr(ctx, -9.5, -4 + pas * 2, 9, 4.5, 2); ctx.fill();
  rr(ctx, 0.5, -4 - pas * 2, 9, 4.5, 2); ctx.fill();

  drawCorps(ctx, a, by, t, seed, tenue, tenueSombre, chemise);

  // --- bras
  const brasCouleur = a.tenue === 'armure' ? '#7b8087' : a.tenue === 'gilet' ? shade(chemise, -0.08) : shade(tenue, -0.12);
  const manche = a.tenue === 'mage' || a.tenue === 'bure';
  const brasG = Math.sin(t * 1.3 + seed) * 0.08 + (o.marche ? Math.sin(t * 10) * 0.4 : 0);
  ctx.fillStyle = brasCouleur;
  ctx.save(); ctx.translate(-10, by + 2); ctx.rotate(0.18 + brasG);
  if (manche) { ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.lineTo(5, 16); ctx.lineTo(-5, 16); ctx.fill(); } else { rr(ctx, -3, 0, 6, 17, 3); ctx.fill(); }
  ctx.fillStyle = peau; ctx.beginPath(); ctx.arc(0, 18, 3.4, 0, 7); ctx.fill();
  ctx.restore();

  const tient = a.accessoire !== 'aucun';
  ctx.save(); ctx.translate(10, by + 2); ctx.rotate(tient ? -0.45 : -0.18 - brasG);
  ctx.fillStyle = brasCouleur;
  if (manche) { ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.lineTo(5, 15); ctx.lineTo(-5, 15); ctx.fill(); } else { rr(ctx, -3, 0, 6, 16, 3); ctx.fill(); }
  ctx.restore();
  const main = tient ? { x: 17, y: by + 15 } : { x: 13.5, y: by + 19 };
  drawAccessoire(ctx, a.accessoire, main, t, seed);
  ctx.fillStyle = peau; ctx.beginPath(); ctx.arc(main.x, main.y, 3.4, 0, 7); ctx.fill();

  // --- tête
  ctx.fillStyle = shade(peau, -0.15); ctx.fillRect(-3, hy + 9, 6, 6); // cou
  if (a.tenue === 'noble') { // fraise
    ctx.fillStyle = '#f4efe4';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * 3.2, hy + 13 + Math.abs(i) * 0.3, 2.6, 0, 7); ctx.fill(); }
  }
  ctx.fillStyle = peau;
  ctx.beginPath(); ctx.ellipse(-12.5, hy + 1, 3, 4, 0, 0, 7); ctx.ellipse(12.5, hy + 1, 3, 4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, hy, 12.5, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.beginPath(); ctx.ellipse(4, hy + 2, 8, 11, 0, -1.2, 1.6); ctx.fill();

  drawVisage(ctx, a, hy, t, seed, regard, o.parle);
  drawBarbe(ctx, a.barbe, hy, cheveux, o.parle ? Math.abs(Math.sin(t * 17)) : 0, t, seed);
  if (a.chapeau !== 'capuche') sousLeChapeau(ctx, a.chapeau, hy, () => drawCheveux(ctx, a.cheveux, hy, cheveux, t, seed));
  drawChapeau(ctx, a.chapeau, hy, tenue, t, seed);
  if (['corbeau', 'chouette', 'colombe'].includes(a.compagnon)) drawEpaule(ctx, a.compagnon, by, t, seed);
  ctx.restore();

  if (!['aucun', 'corbeau', 'chouette', 'colombe'].includes(a.compagnon)) drawCompagnon(ctx, a.compagnon, t, seed);
}

// ------------------------------------------------------------------ corps

function drawCorps(ctx, a, by, t, seed, tenue, tenueSombre, chemise) {
  const tn = a.tenue;
  ctx.fillStyle = tn === 'armure' ? '#8b9097' : tn === 'gilet' ? chemise : tenue;
  ctx.beginPath();
  if (tn === 'robe') {
    ctx.moveTo(-9, by); ctx.lineTo(9, by); ctx.lineTo(15, -3); ctx.quadraticCurveTo(0, 0, -15, -3);
  } else if (tn === 'dame') { // taille fine, jupe en cloche jusqu'au sol
    const v = Math.sin(t * 1.5 + seed) * 0.7;
    ctx.moveTo(-9, by); ctx.lineTo(9, by); ctx.lineTo(7, -21);
    ctx.quadraticCurveTo(16 + v, -12, 18 + v, -1); ctx.quadraticCurveTo(0, 2, -18 + v, -1);
    ctx.quadraticCurveTo(-16 + v, -12, -7, -21);
  } else if (tn === 'corsage') { // le corsage s'arrête à la taille, la jupe est dessinée dessous
    ctx.moveTo(-9, by); ctx.lineTo(9, by); ctx.lineTo(7.5, -19); ctx.lineTo(-7.5, -19);
  } else if (tn === 'bure' || tn === 'mage') {
    ctx.moveTo(-10, by); ctx.lineTo(10, by); ctx.lineTo(14, -2); ctx.lineTo(-14, -2);
  } else if (tn === 'manteau') {
    ctx.moveTo(-10, by); ctx.lineTo(10, by); ctx.lineTo(13, -7); ctx.lineTo(-13, -7);
  } else if (tn === 'haillons') {
    ctx.moveTo(-10, by); ctx.lineTo(10, by); ctx.lineTo(12, -13);
    for (let i = 0; i <= 6; i++) ctx.lineTo(12 - i * 4, -13 + (i % 2 ? -4 : 1));
  } else {
    ctx.moveTo(-10, by); ctx.lineTo(10, by); ctx.lineTo(12, -14); ctx.lineTo(-12, -14);
  }
  ctx.closePath(); ctx.fill();
  // ombrage latéral
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const bas = LONGS.includes(tn) ? -3 : tn === 'manteau' ? -7 : tn === 'corsage' ? -19 : -14;
  ctx.beginPath(); ctx.moveTo(4, by); ctx.lineTo(10, by); ctx.lineTo(LONGS.includes(tn) ? 14.5 : 12, bas); ctx.lineTo(6, bas); ctx.fill();

  switch (tn) {
    case 'corsage': // chemise blanche à l'encolure, laçage croisé
      ctx.fillStyle = chemise;
      ctx.beginPath(); ctx.moveTo(-8, by); ctx.lineTo(8, by); ctx.lineTo(4, by + 6); ctx.lineTo(-4, by + 6); ctx.fill();
      ctx.strokeStyle = '#efe0b8'; ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const y = by + 8 + i * 3; ctx.moveTo(-2, y); ctx.lineTo(2, y + 3); ctx.moveTo(2, y); ctx.lineTo(-2, y + 3); }
      ctx.stroke();
      break;
    case 'dame':
      ctx.fillStyle = shade(tenue, 0.25);
      ctx.beginPath(); ctx.moveTo(-8, by); ctx.lineTo(8, by); ctx.lineTo(0, by + 7); ctx.fill();
      ctx.fillStyle = '#d8b25a'; ctx.fillRect(-7.5, -22, 15, 2.2);
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 0.8;
      for (const x of [-8, -3, 3, 8]) { ctx.beginPath(); ctx.moveTo(x * 0.6, -20); ctx.lineTo(x * 1.6, -2); ctx.stroke(); }
      break;
    case 'tablier':
      ctx.fillStyle = '#efe6d2';
      rr(ctx, -7, by + 8, 14, 20, 3); ctx.fill();
      ctx.fillRect(-5, by + 1, 10, 8);
      break;
    case 'gilet':
      ctx.fillStyle = tenue;
      ctx.beginPath(); ctx.moveTo(-10, by); ctx.lineTo(-2.5, by); ctx.lineTo(-1.5, -14); ctx.lineTo(-12, -14); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, by); ctx.lineTo(2.5, by); ctx.lineTo(1.5, -14); ctx.lineTo(12, -14); ctx.fill();
      ctx.fillStyle = '#c9a44c';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-3.2, by + 6 + i * 6, 0.9, 0, 7); ctx.fill(); }
      break;
    case 'manteau':
      ctx.strokeStyle = tenueSombre; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, by + 2); ctx.lineTo(0, -8); ctx.stroke();
      ctx.fillStyle = '#d8b25a';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(2.5, by + 7 + i * 7, 1.1, 0, 7); ctx.fill(); }
      break;
    case 'armure':
      ctx.strokeStyle = '#5b6066'; ctx.lineWidth = 1.2;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-11, by + i * 6); ctx.lineTo(11, by + i * 6); ctx.stroke(); }
      ctx.fillStyle = tenue; rr(ctx, -3, by, 6, 24, 1); ctx.fill();
      break;
    case 'noble':
      ctx.fillStyle = shade(tenue, 0.15);
      ctx.beginPath(); ctx.ellipse(-10, by + 2, 4.5, 3.5, 0, 0, 7); ctx.ellipse(10, by + 2, 4.5, 3.5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#d8b25a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-6, by + 2); ctx.lineTo(0, -15); ctx.lineTo(6, by + 2); ctx.stroke();
      ctx.fillStyle = '#e8c860';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, by + 5 + i * 5, 1, 0, 7); ctx.fill(); }
      break;
    case 'haillons':
      ctx.fillStyle = shade(tenue, 0.2); ctx.fillRect(-8, by + 5, 5, 5);
      ctx.fillStyle = shade(tenue, -0.3); ctx.fillRect(4, by + 13, 4, 4);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.6;
      ctx.strokeRect(-8, by + 5, 5, 5); ctx.strokeRect(4, by + 13, 4, 4);
      break;
    case 'bure':
      ctx.strokeStyle = '#d9c79a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(11, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -20); ctx.quadraticCurveTo(4 + Math.sin(t * 2 + seed), -14, 3, -9); ctx.stroke();
      break;
    case 'royale':
      ctx.fillStyle = '#f4f0e6';
      ctx.beginPath(); ctx.ellipse(0, by + 2, 13, 5, 0, 0, 7); ctx.fill();
      ctx.fillRect(-2.5, by + 2, 5, 34);
      ctx.fillStyle = '#1a1210';
      for (const [x, y] of [[-8, 1], [-3, 4], [3, 4], [8, 1], [0, 12], [0, 22], [0, 30]]) { ctx.fillRect(x - 0.6, by + y, 1.2, 2.2); }
      ctx.fillStyle = '#e3bd3a'; ctx.fillRect(-12, -16, 24, 2);
      break;
    case 'mage':
      ctx.fillStyle = '#e8c860';
      for (const [x, y] of [[-6, 10], [5, 16], [-3, 24], [7, 30], [-8, 33]]) etoile(ctx, x, by + y, 1.6 + Math.sin(t * 3 + x) * 0.3);
      ctx.beginPath(); ctx.arc(3, by + 6, 2.4, 0.6, 5.6); ctx.fill();
      break;
  }
  if (!LONGS.includes(tn) && !['manteau', 'noble', 'corsage'].includes(tn)) { // ceinture
    ctx.fillStyle = '#2b1c12'; ctx.fillRect(-11.5, -19, 23, 3.2);
    ctx.fillStyle = '#c9a44c'; ctx.fillRect(-2, -19.3, 4, 3.8);
  }
}

function etoile(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2, rr2 = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(ang) * rr2, y + Math.sin(ang) * rr2);
  }
  ctx.fill();
}

// ------------------------------------------------------------------ visage

function drawVisage(ctx, a, hy, t, seed, regard, parle) {
  const ex = regard * 1.6;
  const cligne = ((t + seed * 3.1) % 4.3) < 0.14;
  const expr = a.expression;
  // yeux
  if (cligne) {
    ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-6.5, hy + 1); ctx.lineTo(-2.5, hy + 1); ctx.moveTo(2.5, hy + 1); ctx.lineTo(6.5, hy + 1); ctx.stroke();
  } else {
    const h = expr === 'surpris' ? 3.8 : expr === 'malicieux' ? 2.4 : 3.2;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-4.5, hy + 0.5, 2.8, h, 0, 0, 7); ctx.ellipse(4.5, hy + 0.5, 2.8, h, 0, 0, 7); ctx.fill();
    ctx.fillStyle = a.yeux;
    ctx.beginPath(); ctx.arc(-4.5 + ex, hy + 1, 1.9, 0, 7); ctx.arc(4.5 + ex, hy + 1, 1.9, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-3.8 + ex, hy, 0.6, 0, 7); ctx.arc(5.2 + ex, hy, 0.6, 0, 7); ctx.fill();
    if (a.genre === 'femme') { // cils
      ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-7, hy - 1.6); ctx.lineTo(-8.6, hy - 3); ctx.moveTo(-6.2, hy - 2.4); ctx.lineTo(-7.2, hy - 4);
      ctx.moveTo(7, hy - 1.6); ctx.lineTo(8.6, hy - 3); ctx.moveTo(6.2, hy - 2.4); ctx.lineTo(7.2, hy - 4);
      ctx.stroke();
    }
  }
  // sourcils selon l'expression
  ctx.strokeStyle = a.cheveux === 'chauve' || a.cheveux === 'rase' ? shade(a.peau, -0.4) : a.couleurCheveux; ctx.lineWidth = 1.5;
  const s = { souriant: [0, 0], neutre: [0, 0], malicieux: [1.5, -1], surpris: [-1.6, -1.6], grognon: [2, 2], triste: [-1.5, 1.5] }[expr] || [0, 0];
  // s[0] : décalage du bout intérieur, s[1] : du bout extérieur (négatif = plus haut)
  ctx.beginPath();
  ctx.moveTo(-7, hy - 4 - s[1] * 0.3 + (expr === 'triste' ? 1 : 0)); ctx.lineTo(-2.5, hy - 4.5 + s[0]);
  ctx.moveTo(2.5, hy - 4.5 + (expr === 'malicieux' ? -1.5 : s[0])); ctx.lineTo(7, hy - 4 - s[1] * 0.3 + (expr === 'triste' ? 1 : 0));
  ctx.stroke();
  // joues
  ctx.fillStyle = a.visage === 'joues' ? 'rgba(235,80,90,0.45)' : 'rgba(220,90,80,0.22)';
  ctx.beginPath(); ctx.arc(-7.5, hy + 5, a.visage === 'joues' ? 3 : 2.4, 0, 7); ctx.arc(7.5, hy + 5, a.visage === 'joues' ? 3 : 2.4, 0, 7); ctx.fill();
  // bouche (lèvres rosées pour une femme)
  const levres = a.genre === 'femme' ? '#a8384a' : '#6b2a22';
  ctx.fillStyle = levres; ctx.strokeStyle = levres; ctx.lineWidth = a.genre === 'femme' ? 1.5 : 1.2;
  if (parle) {
    const ouv = 1 + Math.abs(Math.sin(t * 17)) * 2.4;
    ctx.beginPath(); ctx.ellipse(0, hy + 7, 2.4, ouv, 0, 0, 7); ctx.fill();
  } else if (expr === 'surpris') {
    ctx.beginPath(); ctx.ellipse(0, hy + 7, 1.8, 2.4, 0, 0, 7); ctx.fill();
  } else if (expr === 'neutre') {
    ctx.beginPath(); ctx.moveTo(-2.5, hy + 7); ctx.lineTo(2.5, hy + 7); ctx.stroke();
  } else if (expr === 'malicieux') {
    ctx.beginPath(); ctx.moveTo(-3, hy + 6.5); ctx.quadraticCurveTo(1, hy + 8.5, 3.5, hy + 5.5); ctx.stroke();
  } else if (expr === 'grognon' || expr === 'triste') {
    ctx.beginPath(); ctx.arc(0, hy + 9.5, 3, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(0, hy + 5.5, 3, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  }
  // détail du visage
  switch (a.visage) {
    case 'rousseur':
      ctx.fillStyle = 'rgba(150,80,40,0.6)';
      for (const [x, y] of [[-8, 3], [-6, 4.5], [-9, 5], [-7, 6.3], [8, 3], [6, 4.5], [9, 5], [7, 6.3], [-1, 3.2], [1, 3.4]]) { ctx.beginPath(); ctx.arc(x, hy + y, 0.55, 0, 7); ctx.fill(); }
      break;
    case 'cicatrice':
      ctx.strokeStyle = 'rgba(130,40,40,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(3, hy - 7); ctx.lineTo(7, hy + 5); ctx.stroke();
      for (const k of [0.25, 0.5, 0.75]) { const x = 3 + 4 * k, y = hy - 7 + 12 * k; ctx.beginPath(); ctx.moveTo(x - 1.5, y + 0.4); ctx.lineTo(x + 1.5, y - 0.4); ctx.stroke(); }
      break;
    case 'cacheoeil':
      ctx.strokeStyle = '#1a1210'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-12, hy - 5); ctx.lineTo(12, hy + 3); ctx.stroke();
      ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.ellipse(4.5, hy + 0.8, 3.6, 3.4, 0, 0, 7); ctx.fill();
      break;
    case 'lunettes':
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(-4.5, hy + 0.8, 3.6, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(4.5, hy + 0.8, 3.6, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.9, hy + 0.5); ctx.lineTo(0.9, hy + 0.5); ctx.moveTo(-8.1, hy); ctx.lineTo(-12, hy - 1); ctx.moveTo(8.1, hy); ctx.lineTo(12, hy - 1); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(-5.5, hy - 0.5, 1.2, 0, 7); ctx.arc(3.5, hy - 0.5, 1.2, 0, 7); ctx.fill();
      break;
    case 'peinture':
      ctx.fillStyle = 'rgba(170,30,30,0.75)';
      for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) ctx.fillRect(sx > 0 ? 3 : -8, hy + 4 + i * 2.2, 5, 1.1);
      ctx.fillRect(-0.6, hy - 9, 1.2, 5);
      break;
    case 'grain':
      ctx.fillStyle = '#3a2418'; ctx.beginPath(); ctx.arc(5, hy + 7, 0.8, 0, 7); ctx.fill();
      break;
  }
}

function drawCheveux(ctx, style, hy, c, t, seed) {
  ctx.fillStyle = c;
  switch (style) {
    case 'chauve': return;
    case 'rase':
      ctx.globalAlpha *= 0.45;
      ctx.beginPath(); ctx.ellipse(0, hy - 4, 12.5, 9.5, 0, Math.PI, 0); ctx.fill();
      ctx.globalAlpha /= 0.45;
      return;
    case 'court':
      ctx.beginPath(); ctx.ellipse(0, hy - 6, 13, 8.5, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-13, hy - 6); ctx.quadraticCurveTo(-6, hy - 2, -2, hy - 7); ctx.quadraticCurveTo(4, hy - 3, 13, hy - 6); ctx.fill();
      return;
    case 'herisse':
      ctx.beginPath(); ctx.moveTo(-13, hy - 3);
      for (let i = 0; i <= 7; i++) {
        const x = -13 + i * 3.7, h = i % 2 ? 9 : 19 + Math.sin(t * 2 + i + seed) * 0.8;
        ctx.lineTo(x, hy - h);
      }
      ctx.lineTo(13, hy - 3); ctx.quadraticCurveTo(0, hy - 9, -13, hy - 3); ctx.fill();
      return;
    case 'crete':
      ctx.globalAlpha *= 0.4; ctx.beginPath(); ctx.ellipse(0, hy - 4, 12.5, 9.5, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha /= 0.4;
      ctx.beginPath(); ctx.moveTo(-4, hy - 9);
      for (let i = 0; i <= 4; i++) ctx.lineTo(-4 + i * 2, hy - 22 - (i % 2 ? 0 : 4) + Math.sin(t * 2 + i + seed) * 0.6);
      ctx.lineTo(4, hy - 9); ctx.fill();
      return;
    case 'boucles':
      for (let i = 0; i < 9; i++) {
        const ang = Math.PI + (i / 8) * Math.PI;
        ctx.beginPath(); ctx.arc(Math.cos(ang) * 12, hy - 2 + Math.sin(ang) * 11, 5, 0, 7); ctx.fill();
      }
      return;
    case 'afro':
      for (let i = 0; i < 12; i++) {
        const ang = Math.PI * 0.95 + (i / 11) * Math.PI * 1.1;
        ctx.beginPath(); ctx.arc(Math.cos(ang) * 15, hy - 6 + Math.sin(ang) * 14, 6, 0, 7); ctx.fill();
      }
      return;
    case 'carre':
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 14, 10, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(-14, hy - 5, 3.5, 15); ctx.fillRect(10.5, hy - 5, 3.5, 15);
      ctx.fillRect(-12, hy - 9, 24, 5);
      return;
    case 'meche':
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 13.5, 9.5, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-13, hy - 6); ctx.quadraticCurveTo(-4, hy - 10, 6, hy - 9);
      ctx.quadraticCurveTo(-2, hy - 4, -9, hy + 3); ctx.quadraticCurveTo(-12, hy - 1, -13, hy - 6); ctx.fill();
      ctx.fillRect(10, hy - 5, 3.5, 12);
      return;
    case 'long': case 'tresses': case 'queue': case 'couettes':
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 13.5, 9.5, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-13.5, hy - 5); ctx.quadraticCurveTo(-3, hy - 1, 1, hy - 8); ctx.quadraticCurveTo(6, hy - 2, 13.5, hy - 5); ctx.fill();
      if (style === 'long') { ctx.fillRect(-13.5, hy - 5, 3.5, 17); ctx.fillRect(10, hy - 5, 3.5, 17); }
      if (style === 'couettes') {
        ctx.fillStyle = '#c0392b';
        ctx.beginPath(); ctx.arc(-14, hy - 3, 2, 0, 7); ctx.arc(14, hy - 3, 2, 0, 7); ctx.fill();
      }
      return;
    case 'chignon':
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 13, 9, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(0, hy - 16, 6, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(-2, hy - 18, 2, 0, 7); ctx.fill();
  }
}

function drawBarbe(ctx, b, hy, c, ouv, t, seed) {
  ctx.fillStyle = c;
  switch (b) {
    case 'moustache':
      ctx.beginPath(); ctx.ellipse(-3, hy + 4.2, 3.6, 1.6, 0.2, 0, 7); ctx.ellipse(3, hy + 4.2, 3.6, 1.6, -0.2, 0, 7); ctx.fill();
      return;
    case 'bouc':
      ctx.beginPath(); ctx.moveTo(-3, hy + 9 + ouv); ctx.lineTo(3, hy + 9 + ouv); ctx.lineTo(0, hy + 15 + ouv); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, hy + 4.2, 4.5, 1.4, 0, 0, 7); ctx.fill();
      return;
    case 'favoris':
      ctx.beginPath(); ctx.moveTo(-12.5, hy - 3); ctx.lineTo(-9.5, hy - 3); ctx.lineTo(-8, hy + 7); ctx.lineTo(-11.5, hy + 5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(12.5, hy - 3); ctx.lineTo(9.5, hy - 3); ctx.lineTo(8, hy + 7); ctx.lineTo(11.5, hy + 5); ctx.fill();
      return;
    case 'collier':
      ctx.strokeStyle = c; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-12, hy); ctx.quadraticCurveTo(-10, hy + 12, 0, hy + 12.5 + ouv); ctx.quadraticCurveTo(10, hy + 12, 12, hy); ctx.stroke();
      return;
    case 'courte': case 'longue': case 'tressee': {
      const l = b === 'courte' ? 5 : 13;
      ctx.beginPath();
      ctx.moveTo(-12, hy + 1); ctx.quadraticCurveTo(-11, hy + 10 + l, 0, hy + 12 + l + ouv);
      ctx.quadraticCurveTo(11, hy + 10 + l, 12, hy + 1); ctx.lineTo(8, hy + 3);
      ctx.quadraticCurveTo(0, hy + 11, -8, hy + 3); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, hy + 4.2, 5, 1.6, 0, 0, 7); ctx.fill();
      if (b === 'tressee') {
        const q = Math.sin(t * 2.5 + seed) * 1.2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(q * i * 0.4, hy + 26 + i * 4 + ouv, 2.6 - i * 0.4, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#c9a44c'; ctx.fillRect(q - 1.8, hy + 37 + ouv, 3.6, 2.4);
        ctx.fillStyle = c;
      }
      ctx.fillStyle = '#6b2a22'; ctx.beginPath(); ctx.ellipse(0, hy + 7.2, 1.8, 0.6 + ouv * 2, 0, 0, 7); ctx.fill();
    }
  }
}

function drawChapeau(ctx, h, hy, tenue, t, seed) {
  switch (h) {
    case 'capuche': {
      ctx.fillStyle = shade(tenue, -0.3);
      ctx.beginPath(); ctx.moveTo(-15, hy + 9);
      ctx.quadraticCurveTo(-17, hy - 18, 0, hy - 19); ctx.quadraticCurveTo(17, hy - 18, 15, hy + 9);
      ctx.lineTo(11, hy + 6); ctx.quadraticCurveTo(12, hy - 12, 0, hy - 12); ctx.quadraticCurveTo(-12, hy - 12, -11, hy + 6);
      ctx.closePath(); ctx.fill();
      return;
    }
    case 'coiffe': // bonnet de lin blanc noué, bordé d'un petit volant
      ctx.fillStyle = '#efe8da';
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 14, 10.5, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, hy - 5); ctx.quadraticCurveTo(-15, hy + 3, -12, hy + 6); ctx.lineTo(-10.5, hy - 3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14, hy - 5); ctx.quadraticCurveTo(15, hy + 3, 12, hy + 6); ctx.lineTo(10.5, hy - 3); ctx.fill();
      ctx.fillStyle = '#fbf7ee';
      for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.arc(i * 2.1, hy - 4.5 - Math.cos(i / 6) * 1.2, 1.6, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.ellipse(0, hy - 6, 11, 7.5, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      return;
    case 'diademe': {
      const brille = 0.5 + Math.sin(t * 3 + seed) * 0.5;
      ctx.strokeStyle = '#e3bd3a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, hy - 6, 12.5, 5, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = '#e3bd3a';
      ctx.beginPath(); ctx.moveTo(-3, hy - 10.5); ctx.lineTo(0, hy - 15); ctx.lineTo(3, hy - 10.5); ctx.fill();
      ctx.fillStyle = `rgba(90,170,255,${0.75 + brille * 0.25})`;
      ctx.beginPath(); ctx.arc(0, hy - 11.5, 1.5, 0, 7); ctx.fill();
      return;
    }
    case 'paille':
      ctx.fillStyle = '#d9b45a';
      ctx.beginPath(); ctx.ellipse(0, hy - 9, 21, 5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, hy - 12, 10, 8, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#8a3a2a'; ctx.fillRect(-10, hy - 13, 20, 3);
      ctx.strokeStyle = 'rgba(120,80,20,0.4)'; ctx.lineWidth = 0.6;
      for (let i = -18; i < 19; i += 4) { ctx.beginPath(); ctx.moveTo(i, hy - 11); ctx.lineTo(i * 1.1, hy - 6.5); ctx.stroke(); }
      return;
    case 'bonnet': {
      const f = Math.sin(t * 2 + seed) * 2;
      ctx.fillStyle = tenue;
      ctx.beginPath(); ctx.moveTo(-13, hy - 6); ctx.quadraticCurveTo(-8, hy - 22, 6, hy - 20);
      ctx.quadraticCurveTo(16 + f, hy - 18, 18 + f, hy - 8); ctx.lineTo(13, hy - 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#efe6d2'; ctx.beginPath(); ctx.arc(18 + f, hy - 7, 3, 0, 7); ctx.fill();
      rr(ctx, -14, hy - 9, 28, 5, 2); ctx.fill();
      return;
    }
    case 'beret':
      ctx.fillStyle = shade(tenue, -0.2);
      ctx.beginPath(); ctx.ellipse(-2, hy - 11, 14, 6, -0.15, 0, 7); ctx.fill();
      ctx.fillRect(-1, hy - 19, 2, 3);
      return;
    case 'bandana': {
      const f = Math.sin(t * 3 + seed) * 1.5;
      ctx.fillStyle = shade(tenue, 0.1);
      ctx.beginPath(); ctx.ellipse(0, hy - 7, 13.5, 8, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(-13.5, hy - 8, 27, 3.5);
      ctx.beginPath(); ctx.moveTo(12, hy - 6); ctx.lineTo(19 + f, hy - 2); ctx.lineTo(16 + f, hy + 1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(12, hy - 6); ctx.lineTo(20, hy - 8 + f); ctx.lineTo(19, hy - 4 + f); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      for (const [x, y] of [[-6, -11], [0, -13], [6, -11], [-9, -7], [9, -7]]) { ctx.beginPath(); ctx.arc(x, hy + y, 0.8, 0, 7); ctx.fill(); }
      return;
    }
    case 'fleurs': {
      const cols = ['#f4d35e', '#ee6c8a', '#ffffff', '#9ad1f0', '#f08a4b'];
      for (let i = 0; i < 7; i++) {
        const ang = Math.PI + 0.25 + (i / 6) * (Math.PI - 0.5);
        const x = Math.cos(ang) * 12.5, y = hy - 4 + Math.sin(ang) * 10;
        ctx.fillStyle = '#4c8a3c'; ctx.beginPath(); ctx.ellipse(x + 2, y + 1, 2.5, 1.2, ang, 0, 7); ctx.fill();
        ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
        ctx.fillStyle = '#f7e08a'; ctx.beginPath(); ctx.arc(x, y, 0.9, 0, 7); ctx.fill();
      }
      return;
    }
    case 'plume': {
      const f = Math.sin(t * 2.2 + seed) * 0.12;
      ctx.fillStyle = shade(tenue, -0.15);
      ctx.beginPath(); ctx.moveTo(-14, hy - 6); ctx.quadraticCurveTo(-6, hy - 20, 16, hy - 12); ctx.lineTo(14, hy - 6); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(4, hy - 15); ctx.rotate(-0.9 + f);
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(0, -9, 2.6, 10, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7a1e14'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.stroke();
      ctx.restore();
      return;
    }
    case 'tricorne':
      ctx.fillStyle = '#4a3428';
      ctx.beginPath(); ctx.moveTo(-19, hy - 7); ctx.quadraticCurveTo(0, hy - 2, 19, hy - 7);
      ctx.lineTo(12, hy - 19); ctx.quadraticCurveTo(0, hy - 25, -12, hy - 19); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-19, hy - 7); ctx.quadraticCurveTo(0, hy - 2, 19, hy - 7); ctx.stroke();
      return;
    case 'haut':
      ctx.fillStyle = '#1e1a20';
      ctx.beginPath(); ctx.ellipse(0, hy - 9, 17, 4, 0, 0, 7); ctx.fill();
      rr(ctx, -10, hy - 31, 20, 23, 2); ctx.fill();
      ctx.fillStyle = shade(tenue, 0); ctx.fillRect(-10, hy - 14, 20, 3.5);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-8, hy - 30, 3, 15);
      return;
    case 'toque':
      ctx.fillStyle = '#f4f1ea';
      rr(ctx, -11, hy - 15, 22, 8, 2); ctx.fill();
      for (const [x, y, r] of [[-7, -22, 7], [0, -25, 8], [7, -22, 7]]) { ctx.beginPath(); ctx.arc(x, hy + y, r, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-11, hy - 14); ctx.lineTo(11, hy - 14); ctx.stroke();
      return;
    case 'pointu': {
      const f = Math.sin(t * 1.5 + seed) * 2;
      ctx.fillStyle = '#2d2440';
      ctx.beginPath(); ctx.ellipse(0, hy - 8, 19, 4.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, hy - 9); ctx.quadraticCurveTo(-2, hy - 26, 6 + f, hy - 34); ctx.quadraticCurveTo(4, hy - 20, 10, hy - 9); ctx.fill();
      ctx.fillStyle = '#c9a44c'; ctx.fillRect(-10, hy - 12, 20, 2.5);
      return;
    }
    case 'couronne': {
      ctx.fillStyle = '#e3bd3a';
      ctx.beginPath(); ctx.moveTo(-11, hy - 8);
      for (let i = 0; i <= 4; i++) { ctx.lineTo(-11 + i * 5.5 - 2.75, hy - 12); ctx.lineTo(-11 + i * 5.5, hy - 19); }
      ctx.lineTo(11, hy - 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b5893f'; ctx.fillRect(-11, hy - 10, 22, 2.5);
      const brille = 0.6 + Math.sin(t * 4 + seed) * 0.4;
      ctx.fillStyle = `rgba(200,30,50,${0.7 + brille * 0.3})`; ctx.beginPath(); ctx.arc(0, hy - 12, 1.8, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a7ad8'; ctx.beginPath(); ctx.arc(-6, hy - 11.5, 1.3, 0, 7); ctx.arc(6, hy - 11.5, 1.3, 0, 7); ctx.fill();
      return;
    }
    case 'casque':
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 14, 12, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#7d838a'; ctx.fillRect(-15, hy - 6, 30, 3.5); ctx.fillRect(-1.3, hy - 6, 2.6, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-5, hy - 12, 3, 2, -0.5, 0, 7); ctx.fill();
      return;
    case 'laurier':
      for (const s2 of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const ang = Math.PI * (s2 < 0 ? 0.95 + i * 0.09 : 0.05 - i * 0.09);
          const x = Math.cos(ang) * 12.5, y = hy - 4 - Math.abs(Math.sin(ang)) * 9;
          ctx.fillStyle = i % 2 ? '#5f8a35' : '#7aa848';
          ctx.beginPath(); ctx.ellipse(x, y, 3.6, 1.6, ang + s2 * 1.2, 0, 7); ctx.fill();
        }
      }
      ctx.fillStyle = '#e3bd3a'; ctx.beginPath(); ctx.arc(0, hy - 13, 1.4, 0, 7); ctx.fill();
      return;
    case 'aureole': {
      const f = Math.sin(t * 2 + seed) * 1.5;
      const g = ctx.createRadialGradient(0, hy - 20 + f, 2, 0, hy - 20 + f, 20);
      g.addColorStop(0, 'rgba(255,240,170,0.5)'); g.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, hy - 20 + f, 20, 0, 7); ctx.fill();
      ctx.strokeStyle = '#f4d35e'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, hy - 20 + f, 10, 3.2, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,220,0.8)'; ctx.lineWidth = 0.8; ctx.stroke();
      return;
    }
    case 'masque_loup': {
      ctx.fillStyle = '#6e7480';
      for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s2 * 5, hy - 10); ctx.lineTo(s2 * 13, hy - 26); ctx.lineTo(s2 * 14, hy - 7); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-14, hy - 6); ctx.quadraticCurveTo(-14, hy - 16, 0, hy - 16); ctx.quadraticCurveTo(14, hy - 16, 14, hy - 6);
      ctx.lineTo(13, hy + 3); ctx.lineTo(4, hy + 2); ctx.lineTo(0, hy + 7); ctx.lineTo(-4, hy + 2); ctx.lineTo(-13, hy + 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a1e22';
      for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s2 * 7, hy - 13); ctx.lineTo(s2 * 12, hy - 22); ctx.lineTo(s2 * 12, hy - 11); ctx.fill(); }
      ctx.fillStyle = '#c9c2b4'; ctx.beginPath(); ctx.ellipse(0, hy + 2, 5, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#141016'; ctx.beginPath(); ctx.ellipse(0, hy + 4.5, 2.4, 1.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb020';
      ctx.beginPath(); ctx.moveTo(-9, hy - 2); ctx.lineTo(-3, hy); ctx.lineTo(-8, hy + 1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(9, hy - 2); ctx.lineTo(3, hy); ctx.lineTo(8, hy + 1); ctx.fill();
      return;
    }
    case 'viking':
      ctx.fillStyle = '#efe6cc';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * 11, hy - 9); ctx.quadraticCurveTo(s * 22, hy - 12, s * 20, hy - 26);
        ctx.quadraticCurveTo(s * 17, hy - 15, s * 9, hy - 14); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#8f959b';
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 13.5, 12, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#6b5030'; ctx.fillRect(-14, hy - 7, 28, 3.5); ctx.fillRect(-1.5, hy - 17, 3, 11);
      ctx.fillStyle = '#c9a44c';
      for (const x of [-9, -3, 3, 9]) { ctx.beginPath(); ctx.arc(x, hy - 5.3, 0.9, 0, 7); ctx.fill(); }
      return;
  }
}

// ------------------------------------------------------------------ objets en main

function drawAccessoire(ctx, acc, m, t, seed) {
  const { x, y } = m;
  switch (acc) {
    case 'lanterne': {
      const fl = 0.8 + Math.sin(t * 13 + seed) * 0.1 + Math.sin(t * 7.3) * 0.08;
      const g = ctx.createRadialGradient(x, y + 12, 0, x, y + 12, 26 * fl);
      g.addColorStop(0, 'rgba(255,200,90,0.55)'); g.addColorStop(1, 'rgba(255,160,50,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y + 12, 26 * fl, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 4); ctx.stroke();
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - 4.5, y + 4, 9, 2.5); ctx.fillRect(x - 4.5, y + 17, 9, 2.5);
      ctx.fillStyle = `rgba(255,${190 + fl * 40 | 0},90,0.95)`; ctx.fillRect(x - 3.5, y + 6.5, 7, 10.5);
      ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.ellipse(x, y + 12, 1.3, 2.6 * fl, 0, 0, 7); ctx.fill();
      return;
    }
    case 'torche': {
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.2);
      ctx.fillStyle = '#5a3a1e'; rr(ctx, -1.8, -18, 3.6, 26, 1); ctx.fill();
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-2.5, -19, 5, 4);
      const g = ctx.createRadialGradient(0, -24, 0, 0, -24, 30);
      g.addColorStop(0, 'rgba(255,170,60,0.5)'); g.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -24, 30, 0, 7); ctx.fill();
      flamme(ctx, 0, -19, 11, t, seed);
      ctx.restore();
      return;
    }
    case 'bougie': {
      ctx.fillStyle = '#8a6a3a'; ctx.beginPath(); ctx.ellipse(x, y + 1, 6, 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f1e9d2'; ctx.fillRect(x - 2, y - 11, 4, 12);
      ctx.fillStyle = 'rgba(241,233,210,0.9)'; ctx.beginPath(); ctx.arc(x + 1.5, y - 8, 1, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(x, y - 15, 0, x, y - 15, 18);
      g.addColorStop(0, 'rgba(255,200,100,0.45)'); g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 15, 18, 0, 7); ctx.fill();
      flamme(ctx, x, y - 11, 6, t, seed, 2.2);
      return;
    }
    case 'fourche':
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x - 2, y + 18); ctx.lineTo(x + 3, y - 34); ctx.stroke();
      ctx.strokeStyle = '#8d9399'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 3, y - 33); ctx.lineTo(x + 9, y - 32); ctx.stroke();
      for (const dx of [-3, 3, 9]) { ctx.beginPath(); ctx.moveTo(x + dx, y - 33); ctx.lineTo(x + dx + 0.6, y - 45); ctx.stroke(); }
      return;
    case 'baton':
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y + 20); ctx.lineTo(x + 2, y - 30); ctx.arc(x + 6, y - 30, 4, Math.PI, -0.3); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = `rgba(140,200,255,${0.5 + Math.sin(t * 3 + seed) * 0.3})`;
      ctx.beginPath(); ctx.arc(x + 6, y - 30, 2.4, 0, 7); ctx.fill();
      return;
    case 'hache':
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x + 2, y - 22); ctx.stroke();
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.moveTo(x + 2, y - 22); ctx.quadraticCurveTo(x + 13, y - 26, x + 12, y - 14); ctx.lineTo(x + 2, y - 15); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x + 10, y - 22, 1.2, 7);
      return;
    case 'epee':
      ctx.fillStyle = '#c9ced4';
      ctx.beginPath(); ctx.moveTo(x - 1.6, y - 5); ctx.lineTo(x - 1.6, y - 34); ctx.lineTo(x, y - 38); ctx.lineTo(x + 1.6, y - 34); ctx.lineTo(x + 1.6, y - 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x - 0.4, y - 33, 0.8, 27);
      ctx.fillStyle = '#c9a44c'; rr(ctx, x - 6, y - 6, 12, 2.6, 1); ctx.fill();
      ctx.fillStyle = '#4a2e1a'; ctx.fillRect(x - 1.4, y - 3.5, 2.8, 7);
      ctx.fillStyle = '#c9a44c'; ctx.beginPath(); ctx.arc(x, y + 4.5, 1.8, 0, 7); ctx.fill();
      return;
    case 'arc':
      ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x - 1, y - 24); ctx.quadraticCurveTo(x + 11, y, x - 1, y + 22); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,230,200,0.8)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(x - 1, y - 24); ctx.lineTo(x - 1, y + 22); ctx.stroke();
      return;
    case 'panier':
      ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y + 4, 7, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#a7783f'; rr(ctx, x - 8, y + 3, 16, 10, 3); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(x - 3, y + 3, 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#e3bd62'; ctx.beginPath(); ctx.arc(x + 3, y + 3, 2.4, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,20,0.5)'; ctx.lineWidth = 0.7;
      for (let i = -6; i <= 6; i += 3) { ctx.beginPath(); ctx.moveTo(x + i, y + 4); ctx.lineTo(x + i, y + 12); ctx.stroke(); }
      return;
    case 'bouquet': {
      ctx.strokeStyle = '#3f7a35'; ctx.lineWidth = 1;
      const fl = [[-5, -14, '#ee6c8a'], [0, -17, '#f4d35e'], [5, -14, '#9ad1f0'], [-2, -11, '#ffffff'], [3, -10, '#f08a4b']];
      for (const [dx, dy] of fl) { ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + dx, y + dy); ctx.stroke(); }
      for (const [dx, dy, c] of fl) {
        const b = Math.sin(t * 2 + dx + seed) * 0.5;
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx + b, y + dy, 2.6, 0, 7); ctx.fill();
        ctx.fillStyle = '#f7e08a'; ctx.beginPath(); ctx.arc(x + dx + b, y + dy, 0.9, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#d8c79a'; ctx.beginPath(); ctx.moveTo(x - 4, y - 2); ctx.lineTo(x + 4, y - 2); ctx.lineTo(x + 2, y + 5); ctx.lineTo(x - 2, y + 5); ctx.fill();
      return;
    }
    case 'chope':
      ctx.fillStyle = '#8a5a2e'; rr(ctx, x - 6, y - 6, 10, 13, 2); ctx.fill();
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 5, y + 0.5, 3.5, -1.3, 1.3); ctx.stroke();
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 6, y - 2, 10, 1.2); ctx.fillRect(x - 6, y + 3, 10, 1.2);
      ctx.fillStyle = '#f7f0dc';
      for (const [dx, r] of [[-4, 2.4], [-1, 2.8], [2, 2.4]]) { ctx.beginPath(); ctx.arc(x + dx, y - 6.5 + Math.sin(t * 3 + dx) * 0.3, r, 0, 7); ctx.fill(); }
      return;
    case 'luth':
      ctx.save(); ctx.translate(x - 2, y + 2); ctx.rotate(-0.6);
      ctx.fillStyle = '#6b4220'; ctx.fillRect(-1.2, -24, 2.4, 18);
      ctx.fillStyle = '#4a2e14'; ctx.fillRect(-2, -27, 4, 4);
      ctx.fillStyle = '#b87a3a'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2a1a0e'; ctx.beginPath(); ctx.arc(0, -2, 2, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,200,0.6)'; ctx.lineWidth = 0.4;
      for (const dx of [-0.8, 0, 0.8]) { ctx.beginPath(); ctx.moveTo(dx, -24); ctx.lineTo(dx, 5); ctx.stroke(); }
      ctx.restore();
      return;
    case 'sac': {
      const b = Math.sin(t * 2.5 + seed) * 0.15;
      ctx.save(); ctx.translate(x, y + 2); ctx.rotate(b);
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 3); ctx.stroke();
      ctx.fillStyle = '#8a5a2e'; ctx.beginPath(); ctx.moveTo(-2, 3); ctx.quadraticCurveTo(-8, 12, 0, 14); ctx.quadraticCurveTo(8, 12, 2, 3); ctx.fill();
      ctx.fillStyle = '#e3bd3a'; ctx.beginPath(); ctx.arc(0, 9, 2, 0, 7); ctx.fill();
      ctx.restore();
      return;
    }
    case 'livre':
      ctx.fillStyle = '#4a2a5a'; rr(ctx, x - 6, y - 4, 12, 15, 1.5); ctx.fill();
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(x + 4, y - 3, 1.6, 13);
      ctx.fillStyle = `rgba(200,160,255,${0.6 + Math.sin(t * 2.5 + seed) * 0.3})`;
      ctx.beginPath(); ctx.arc(x - 0.5, y + 3.5, 2.6, 0, 7); ctx.fill();
      return;
    case 'baguette': {
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 1, y + 3); ctx.lineTo(x + 6, y - 15); ctx.stroke(); ctx.lineCap = 'butt';
      const k = (t * 1.3 + seed) % 1;
      ctx.fillStyle = `rgba(255,240,150,${1 - k})`;
      etoile(ctx, x + 6 + k * 4, y - 16 - k * 6, 2.5);
      ctx.fillStyle = 'rgba(255,250,200,0.9)'; etoile(ctx, x + 6, y - 15.5, 1.6 + Math.sin(t * 6 + seed) * 0.4);
      return;
    }
    case 'boule': {
      ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.moveTo(x - 5, y + 4); ctx.lineTo(x + 5, y + 4); ctx.lineTo(x + 3, y); ctx.lineTo(x - 3, y); ctx.fill();
      const g = ctx.createRadialGradient(x - 2, y - 9, 1, x, y - 6, 8);
      g.addColorStop(0, '#eaf4ff'); g.addColorStop(0.5, `rgba(140,120,230,${0.75 + Math.sin(t * 2 + seed) * 0.2})`); g.addColorStop(1, '#3a2a7a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 6, 7, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.sin(t * 3 + seed) * 0.3})`;
      ctx.beginPath(); ctx.arc(x + Math.sin(t * 1.5) * 2.5, y - 6 + Math.cos(t * 1.5) * 2, 1.4, 0, 7); ctx.fill();
      return;
    }
    case 'faux':
      ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x - 1, y + 20); ctx.lineTo(x + 3, y - 38); ctx.stroke();
      ctx.fillStyle = '#c9ced4';
      ctx.beginPath(); ctx.moveTo(x + 3, y - 38); ctx.quadraticCurveTo(x - 14, y - 46, x - 26, y - 30); ctx.quadraticCurveTo(x - 12, y - 38, x + 3, y - 33); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(x - 24, y - 31); ctx.quadraticCurveTo(x - 12, y - 41, x + 2, y - 37); ctx.stroke();
      return;
    case 'crane':
      ctx.fillStyle = '#ece6d2';
      ctx.beginPath(); ctx.arc(x, y - 5, 6, 0, 7); ctx.fill();
      ctx.fillRect(x - 3.5, y - 1, 7, 4);
      ctx.fillStyle = '#1a1210';
      ctx.beginPath(); ctx.arc(x - 2.3, y - 5, 1.6, 0, 7); ctx.arc(x + 2.3, y - 5, 1.6, 0, 7); ctx.fill();
      ctx.fillRect(x - 0.5, y - 2.5, 1, 1.5);
      ctx.fillStyle = `rgba(120,255,140,${0.25 + Math.sin(t * 3 + seed) * 0.2})`;
      ctx.beginPath(); ctx.arc(x - 2.3, y - 5, 1, 0, 7); ctx.arc(x + 2.3, y - 5, 1, 0, 7); ctx.fill();
  }
}

function flamme(ctx, x, y, h0, t, seed, w0 = 5) {
  for (let i = 0; i < 3; i++) {
    const h = h0 + Math.sin(t * 14 + i * 2 + seed) * h0 * 0.27 - i * h0 * 0.22;
    const w = w0 - i * w0 * 0.26;
    ctx.fillStyle = ['#e8531c', '#ffa21f', '#ffe9a0'][i];
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w, y - h * 0.6, x + Math.sin(t * 9 + i) * w0 * 0.3, y - h);
    ctx.quadraticCurveTo(x + w, y - h * 0.6, x + w, y); ctx.fill();
  }
}

// ------------------------------------------------------------------ compagnons

function drawEpaule(ctx, kind, by, t, seed) {
  const x = -11, y = by - 1;
  const tilt = Math.sin(t * 0.8 + seed * 2) > 0.6 ? 0.35 : 0;
  ctx.save(); ctx.translate(x, y);
  if (kind === 'colombe') {
    const bat = Math.sin(t * 0.6 + seed) > 0.9 ? Math.sin(t * 28) * 3 : 0;
    ctx.fillStyle = '#f4f2ee';
    ctx.beginPath(); ctx.moveTo(4, -3); ctx.lineTo(10, 1); ctx.lineTo(9, -4); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -4, 5, 3.6, 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#dedad2'; ctx.beginPath(); ctx.ellipse(2, -6 - bat * 0.5, 4.5, 2.2 + Math.abs(bat) * 0.4, -0.3, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(-3.5, -8.5); ctx.rotate(tilt);
    ctx.fillStyle = '#f4f2ee'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8a030'; ctx.beginPath(); ctx.moveTo(-2.6, -0.3); ctx.lineTo(-5.2, 0.6); ctx.lineTo(-2.6, 1.2); ctx.fill();
    ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.arc(-1, -0.6, 0.7, 0, 7); ctx.fill();
    ctx.restore();
  } else if (kind === 'corbeau') {
    const bat = Math.sin(t * 0.5 + seed) > 0.93 ? Math.sin(t * 30) * 4 : 0;
    ctx.fillStyle = '#17141c';
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(10, 4); ctx.lineTo(7, 0); ctx.fill(); // queue
    ctx.beginPath(); ctx.ellipse(0, -4, 5, 4, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1, -6 - bat * 0.5, 4.5, 2.5 + Math.abs(bat) * 0.4, -0.4, 0, 7); ctx.fill(); // aile
    ctx.save(); ctx.translate(-3, -9); ctx.rotate(tilt);
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a3530'; ctx.beginPath(); ctx.moveTo(-3, -0.5); ctx.lineTo(-7.5, 0.8); ctx.lineTo(-3, 1.4); ctx.fill();
    ctx.fillStyle = '#e8d860'; ctx.beginPath(); ctx.arc(-1, -0.8, 0.8, 0, 7); ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#8a6a48';
    ctx.beginPath(); ctx.ellipse(0, -5, 5, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8c3a0'; ctx.beginPath(); ctx.ellipse(0, -3.5, 3, 4, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(0, -12); ctx.rotate(tilt * 0.8);
    ctx.fillStyle = '#8a6a48'; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(-4.5, -6); ctx.lineTo(-1.5, -3.5); ctx.moveTo(4, -2); ctx.lineTo(4.5, -6); ctx.lineTo(1.5, -3.5); ctx.fill();
    const ferme = ((t + seed * 2) % 5) < 0.2;
    ctx.fillStyle = '#f3e3b0';
    ctx.beginPath(); ctx.arc(-1.9, 0, 1.8, 0, 7); ctx.arc(1.9, 0, 1.8, 0, 7); ctx.fill();
    if (!ferme) { ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.arc(-1.9, 0, 1, 0, 7); ctx.arc(1.9, 0, 1, 0, 7); ctx.fill(); }
    else { ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-3.5, 0); ctx.lineTo(-0.5, 0); ctx.moveTo(0.5, 0); ctx.lineTo(3.5, 0); ctx.stroke(); }
    ctx.fillStyle = '#e0a030'; ctx.beginPath(); ctx.moveTo(-0.8, 1.6); ctx.lineTo(0.8, 1.6); ctx.lineTo(0, 3.2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawCompagnon(ctx, kind, t, seed) {
  ctx.save(); ctx.translate(-24, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 2.5, 0, 0, 7); ctx.fill();
  const yeux = (x, y, col, r = 0.9) => {
    if (((t + seed * 1.7) % 3.7) < 0.12) { ctx.fillRect(x - r, y, r * 2, 0.5); return; }
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  };
  switch (kind) {
    case 'chat': {
      const q = Math.sin(t * 2 + seed) * 4;
      ctx.strokeStyle = '#18141a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(4, -2); ctx.quadraticCurveTo(10, -4, 9 + q * 0.4, -12 - Math.abs(q) * 0.3); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#18141a';
      ctx.beginPath(); ctx.ellipse(0, -5, 5.5, 5.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-1, -12, 4.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-5, -13); ctx.lineTo(-4.5, -18); ctx.lineTo(-2, -15); ctx.moveTo(3, -13); ctx.lineTo(2.5, -18); ctx.lineTo(0, -15); ctx.fill();
      ctx.fillStyle = '#18141a';
      yeux(-2.6, -12, '#d8e040'); yeux(0.8, -12, '#d8e040');
      break;
    }
    case 'chien': {
      const q = Math.sin(t * 8 + seed) * 0.5;
      ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(5, -4); ctx.lineTo(10, -8 + q * 4); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#a8703c';
      ctx.beginPath(); ctx.ellipse(0, -5, 6, 5.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-2, -12, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8d6b8'; ctx.beginPath(); ctx.ellipse(-4.5, -10.5, 3, 2.3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6b4220';
      ctx.beginPath(); ctx.ellipse(-6.5, -12, 2, 4, 0.4, 0, 7); ctx.ellipse(2.5, -12, 2, 4, -0.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.arc(-6.6, -11, 1.1, 0, 7); ctx.fill();
      yeux(-4, -13.5, '#1a1210', 0.8); yeux(-0.6, -13.5, '#1a1210', 0.8);
      if (Math.sin(t * 0.7 + seed) > 0) { ctx.fillStyle = '#e06070'; ctx.beginPath(); ctx.ellipse(-5, -8 + Math.sin(t * 9) * 0.4, 1, 1.8, 0, 0, 7); ctx.fill(); }
      break;
    }
    case 'poule': {
      const pique = Math.max(0, Math.sin(t * 1.6 + seed)) ** 6;
      ctx.fillStyle = '#e8a030'; ctx.fillRect(-1.5, -3, 0.8, 3); ctx.fillRect(1, -3, 0.8, 3);
      ctx.fillStyle = '#f4efe4';
      ctx.beginPath(); ctx.ellipse(1, -6, 6, 4.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5, -8); ctx.lineTo(9, -12); ctx.lineTo(7, -6); ctx.fill();
      ctx.save(); ctx.translate(-3, -9); ctx.rotate(pique * 0.9);
      ctx.fillStyle = '#f4efe4'; ctx.beginPath(); ctx.arc(-1, -2, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#d0302a'; ctx.beginPath(); ctx.arc(-1, -5.5, 1.3, 0, 7); ctx.arc(0.5, -5, 1.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8a030'; ctx.beginPath(); ctx.moveTo(-4, -2.5); ctx.lineTo(-6.5, -1.5); ctx.lineTo(-4, -0.8); ctx.fill();
      ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.arc(-2, -2.6, 0.7, 0, 7); ctx.fill();
      ctx.restore();
      break;
    }
    case 'louveteau': {
      const q = Math.sin(t * 6 + seed) * 0.5;
      ctx.strokeStyle = '#6e7480'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(5, -4); ctx.quadraticCurveTo(10, -6, 11, -10 + q * 3); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#7d8290';
      ctx.beginPath(); ctx.ellipse(0, -5, 6, 5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-3, -12, 4.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7, -14); ctx.lineTo(-7, -20); ctx.lineTo(-4, -16); ctx.moveTo(0, -15); ctx.lineTo(1, -21); ctx.lineTo(-2, -16); ctx.fill();
      ctx.fillStyle = '#c9c2b4'; ctx.beginPath(); ctx.ellipse(-6.5, -10.5, 2.8, 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#141016'; ctx.beginPath(); ctx.arc(-8.8, -10.8, 1, 0, 7); ctx.fill();
      yeux(-4.8, -13, '#f0c020', 0.9); yeux(-1.2, -13, '#f0c020', 0.9);
      if (Math.sin(t * 0.4 + seed) > 0.85) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '6px serif'; ctx.fillText('ahouu', -14, -24); }
      break;
    }
    case 'feufollet': {
      const fy = -26 + Math.sin(t * 2 + seed) * 4, fx = Math.cos(t * 1.3 + seed) * 4;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 14);
      g.addColorStop(0, 'rgba(160,230,255,0.9)'); g.addColorStop(0.4, 'rgba(80,170,255,0.45)'); g.addColorStop(1, 'rgba(40,100,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, 14, 0, 7); ctx.fill();
      ctx.fillStyle = '#eaffff'; ctx.beginPath(); ctx.moveTo(fx - 3, fy + 2); ctx.quadraticCurveTo(fx - 3, fy - 4, fx + Math.sin(t * 9) * 1.5, fy - 8); ctx.quadraticCurveTo(fx + 3, fy - 4, fx + 3, fy + 2); ctx.quadraticCurveTo(fx, fy + 5, fx - 3, fy + 2); ctx.fill();
      break;
    }
    case 'crapaud': {
      const saut = Math.max(0, Math.sin(t * 1.1 + seed)) ** 12 * 6;
      const gorge = 1 + Math.max(0, Math.sin(t * 3 + seed)) * 0.6;
      ctx.translate(0, -saut);
      ctx.fillStyle = '#5a7a3a';
      ctx.beginPath(); ctx.ellipse(0, -3.5, 6.5, 4, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-3, -6.5, 2.3, 0, 7); ctx.arc(2.5, -6.5, 2.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#c8d88a'; ctx.beginPath(); ctx.ellipse(0, -1.5, 3 * gorge, 1.6 * gorge, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3d5a28';
      for (const [x, y] of [[-2, -4], [2, -3], [4, -5]]) { ctx.beginPath(); ctx.arc(x, y, 0.7, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#1a1210';
      yeux(-3, -7, '#e8c030', 1.2); yeux(2.5, -7, '#e8c030', 1.2);
      ctx.fillStyle = '#1a1210'; ctx.fillRect(-3.3, -7.4, 0.6, 0.8); ctx.fillRect(2.2, -7.4, 0.6, 0.8);
      break;
    }
  }
  ctx.restore();
}
