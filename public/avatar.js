'use strict';
/* Personnages des joueurs : petits villageois dessinés au canvas, entièrement personnalisables,
   et vivants (respiration, balancement, clignement des yeux, bouche qui parle, cape qui ondule). */

const AVATAR = {
  peau: ['#f7dcc8', '#eec1a0', '#d9a07a', '#b97a52', '#8d5a3b', '#5e3b26'],
  cheveux: [
    ['chauve', 'Chauve'], ['court', 'Court'], ['herisse', 'Hérissé'], ['boucles', 'Bouclé'], ['long', 'Long'],
    ['queue', 'Queue'], ['chignon', 'Chignon'], ['tresses', 'Tresses'],
  ],
  couleurCheveux: ['#1d1611', '#4a2e1b', '#7b4a26', '#b5762f', '#e3bd62', '#cfc8bd', '#8f2d1d', '#3b4f8a'],
  barbe: [['aucune', 'Aucune'], ['moustache', 'Moustache'], ['bouc', 'Bouc'], ['courte', 'Courte'], ['longue', 'Longue']],
  tenue: [['tunique', 'Tunique'], ['robe', 'Robe'], ['tablier', 'Tablier'], ['manteau', 'Manteau'], ['cape', 'Cape'], ['armure', 'Armure']],
  couleurTenue: ['#7a2e2a', '#2f5d3a', '#2e4a7a', '#6b4a8a', '#8a6a2e', '#4a4a4a', '#a8553a', '#2e6f74', '#b08a5a', '#5a2e4a'],
  chapeau: [
    ['aucun', 'Aucun'], ['capuche', 'Capuche'], ['paille', 'Paille'], ['bonnet', 'Bonnet'], ['beret', 'Béret'],
    ['fleurs', 'Couronne de fleurs'], ['pointu', 'Chapeau pointu'], ['casque', 'Casque'],
  ],
  accessoire: [
    ['aucun', 'Rien'], ['lanterne', 'Lanterne'], ['torche', 'Torche'], ['fourche', 'Fourche'], ['baton', 'Bâton'],
    ['hache', 'Hache'], ['panier', 'Panier'], ['livre', 'Grimoire'],
  ],
  yeux: ['#3b2a1a', '#2f5d8a', '#3c7a3c', '#6d6d6d', '#a06a2a'],
};

function avatarAleatoire() {
  const pick = (a) => { const v = a[Math.floor(Math.random() * a.length)]; return Array.isArray(v) ? v[0] : v; };
  return {
    peau: pick(AVATAR.peau), cheveux: pick(AVATAR.cheveux), couleurCheveux: pick(AVATAR.couleurCheveux),
    barbe: Math.random() < 0.6 ? 'aucune' : pick(AVATAR.barbe), tenue: pick(AVATAR.tenue),
    couleurTenue: pick(AVATAR.couleurTenue), chapeau: Math.random() < 0.35 ? 'aucun' : pick(AVATAR.chapeau),
    accessoire: pick(AVATAR.accessoire), yeux: pick(AVATAR.yeux),
  };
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

/**
 * Dessine un personnage, les pieds en (0,0). Hauteur ≈ 70 unités.
 * o : { t (secondes), seed, parle (bool), regard (-1..1), marche (0..1) }
 */
function drawAvatar(ctx, av, o = {}) {
  const a = Object.assign({
    peau: '#eec1a0', cheveux: 'court', couleurCheveux: '#4a2e1b', barbe: 'aucune', tenue: 'tunique',
    couleurTenue: '#7a2e2a', chapeau: 'aucun', accessoire: 'aucun', yeux: '#3b2a1a',
  }, av || {});
  const t = o.t || 0, seed = o.seed || 0;
  const souffle = Math.sin(t * 2.3 + seed) * 0.9;
  const sway = Math.sin(t * 0.9 + seed * 1.7) * 0.035;
  const regard = o.regard || 0;
  const peau = a.peau, tenue = a.couleurTenue, tenueSombre = shade(tenue, -0.35), cheveux = a.couleurCheveux;

  // ombre au sol
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.rotate(sway);
  const hy = -50 - souffle * 0.6; // centre de la tête

  // --- dans le dos : cape, manteau, cheveux longs
  if (a.tenue === 'cape' || a.chapeau === 'capuche') {
    const w = Math.sin(t * 2.6 + seed) * 2.5;
    ctx.fillStyle = a.tenue === 'cape' ? tenueSombre : shade(tenue, -0.45);
    ctx.beginPath();
    ctx.moveTo(-11, -38); ctx.quadraticCurveTo(-19 - w, -18, -17 - w, -3);
    ctx.quadraticCurveTo(0, 1 + w * 0.3, 17 + w * 0.6, -3);
    ctx.quadraticCurveTo(19 + w * 0.4, -20, 11, -38); ctx.closePath(); ctx.fill();
  }
  if (['long', 'tresses', 'queue'].includes(a.cheveux) && a.chapeau !== 'capuche') {
    ctx.fillStyle = cheveux;
    if (a.cheveux === 'long') { rr(ctx, -13, hy - 4, 26, 26, 8); ctx.fill(); }
    if (a.cheveux === 'queue') {
      const q = Math.sin(t * 3 + seed) * 2;
      ctx.beginPath(); ctx.ellipse(12 + q, hy + 6, 4, 11, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    if (a.cheveux === 'tresses') {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(s * 12, hy + 4 + i * 5.5, 3.4 - i * 0.3, 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }

  // --- jambes
  const pas = (o.marche || 0) * Math.sin(t * 10);
  ctx.fillStyle = '#3a2a20';
  if (a.tenue !== 'robe') {
    rr(ctx, -8, -16, 6.5, 14 + pas * 2, 2); ctx.fill();
    rr(ctx, 1.5, -16, 6.5, 14 - pas * 2, 2); ctx.fill();
  }
  ctx.fillStyle = '#24170f';
  rr(ctx, -9.5, -4 + pas * 2, 9, 4.5, 2); ctx.fill();
  rr(ctx, 0.5, -4 - pas * 2, 9, 4.5, 2); ctx.fill();

  // --- corps
  const by = -38 - souffle * 0.5;
  ctx.fillStyle = a.tenue === 'armure' ? '#8b9097' : tenue;
  ctx.beginPath();
  if (a.tenue === 'robe') {
    ctx.moveTo(-9, by); ctx.lineTo(9, by); ctx.lineTo(15, -3); ctx.quadraticCurveTo(0, 0, -15, -3);
  } else if (a.tenue === 'manteau') {
    ctx.moveTo(-10, by); ctx.lineTo(10, by); ctx.lineTo(13, -7); ctx.lineTo(-13, -7);
  } else {
    ctx.moveTo(-10, by); ctx.lineTo(10, by); ctx.lineTo(12, -14); ctx.lineTo(-12, -14);
  }
  ctx.closePath(); ctx.fill();
  // ombrage latéral
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.moveTo(4, by); ctx.lineTo(10, by); ctx.lineTo(a.tenue === 'robe' ? 15 : 12, a.tenue === 'robe' ? -3 : -14); ctx.lineTo(6, -14); ctx.fill();

  if (a.tenue === 'tablier') {
    ctx.fillStyle = '#efe6d2';
    rr(ctx, -7, by + 8, 14, 20, 3); ctx.fill();
    ctx.fillRect(-5, by + 1, 10, 8);
  }
  if (a.tenue === 'manteau') {
    ctx.strokeStyle = tenueSombre; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, by + 2); ctx.lineTo(0, -8); ctx.stroke();
    ctx.fillStyle = '#d8b25a';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(2.5, by + 7 + i * 7, 1.1, 0, 7); ctx.fill(); }
  }
  if (a.tenue === 'armure') {
    ctx.strokeStyle = '#5b6066'; ctx.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-11, by + i * 6); ctx.lineTo(11, by + i * 6); ctx.stroke(); }
    ctx.fillStyle = tenue; rr(ctx, -3, by, 6, 24, 1); ctx.fill(); // tabard
  }
  if (a.tenue !== 'robe' && a.tenue !== 'manteau') { // ceinture
    ctx.fillStyle = '#2b1c12'; ctx.fillRect(-11.5, -19, 23, 3.2);
    ctx.fillStyle = '#c9a44c'; ctx.fillRect(-2, -19.3, 4, 3.8);
  }

  // --- bras
  const brasG = Math.sin(t * 1.3 + seed) * 0.08 + (o.marche ? Math.sin(t * 10) * 0.4 : 0);
  ctx.fillStyle = a.tenue === 'armure' ? '#7b8087' : shade(tenue, -0.12);
  ctx.save(); ctx.translate(-10, by + 2); ctx.rotate(0.18 + brasG);
  rr(ctx, -3, 0, 6, 17, 3); ctx.fill();
  ctx.fillStyle = peau; ctx.beginPath(); ctx.arc(0, 18, 3.4, 0, 7); ctx.fill();
  ctx.restore();

  const tient = a.accessoire !== 'aucun';
  ctx.save(); ctx.translate(10, by + 2); ctx.rotate(tient ? -0.45 : -0.18 - brasG);
  ctx.fillStyle = a.tenue === 'armure' ? '#7b8087' : shade(tenue, -0.12);
  rr(ctx, -3, 0, 6, 16, 3); ctx.fill();
  ctx.restore();
  const main = tient ? { x: 17, y: by + 15 } : { x: 13.5, y: by + 19 };
  drawAccessoire(ctx, a.accessoire, main, t, seed);
  ctx.fillStyle = peau; ctx.beginPath(); ctx.arc(main.x, main.y, 3.4, 0, 7); ctx.fill();

  // --- tête
  ctx.fillStyle = shade(peau, -0.15); ctx.fillRect(-3, hy + 9, 6, 6); // cou
  ctx.fillStyle = peau;
  ctx.beginPath(); ctx.ellipse(-12.5, hy + 1, 3, 4, 0, 0, 7); ctx.ellipse(12.5, hy + 1, 3, 4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, hy, 12.5, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.beginPath(); ctx.ellipse(4, hy + 2, 8, 11, 0, -1.2, 1.6); ctx.fill();

  // yeux
  const cligne = ((t + seed * 3.1) % 4.3) < 0.14;
  const ex = regard * 1.6;
  if (cligne) {
    ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-6.5, hy + 1); ctx.lineTo(-2.5, hy + 1); ctx.moveTo(2.5, hy + 1); ctx.lineTo(6.5, hy + 1); ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-4.5, hy + 0.5, 2.8, 3.2, 0, 0, 7); ctx.ellipse(4.5, hy + 0.5, 2.8, 3.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = a.yeux;
    ctx.beginPath(); ctx.arc(-4.5 + ex, hy + 1, 1.9, 0, 7); ctx.arc(4.5 + ex, hy + 1, 1.9, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-3.8 + ex, hy, 0.6, 0, 7); ctx.arc(5.2 + ex, hy, 0.6, 0, 7); ctx.fill();
  }
  // sourcils
  ctx.strokeStyle = a.cheveux === 'chauve' ? shade(peau, -0.4) : cheveux; ctx.lineWidth = 1.5;
  const sb = o.inquiet ? 1.2 : 0;
  ctx.beginPath(); ctx.moveTo(-7, hy - 4 + sb); ctx.lineTo(-2.5, hy - 4.5 - sb); ctx.moveTo(2.5, hy - 4.5 - sb); ctx.lineTo(7, hy - 4 + sb); ctx.stroke();
  // joues
  ctx.fillStyle = 'rgba(220,90,80,0.22)';
  ctx.beginPath(); ctx.arc(-7.5, hy + 5, 2.4, 0, 7); ctx.arc(7.5, hy + 5, 2.4, 0, 7); ctx.fill();
  // bouche
  ctx.fillStyle = '#6b2a22'; ctx.strokeStyle = '#6b2a22'; ctx.lineWidth = 1.2;
  if (o.parle) {
    const ouv = 1 + Math.abs(Math.sin(t * 17)) * 2.4;
    ctx.beginPath(); ctx.ellipse(0, hy + 7, 2.4, ouv, 0, 0, 7); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, hy + 5.5, 3, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  }

  drawBarbe(ctx, a.barbe, hy, cheveux, o.parle ? Math.abs(Math.sin(t * 17)) : 0);
  if (a.chapeau !== 'capuche') drawCheveux(ctx, a.cheveux, hy, cheveux, t, seed);
  drawChapeau(ctx, a.chapeau, hy, tenue, t, seed, a.cheveux, cheveux);
  ctx.restore();
}

function drawCheveux(ctx, style, hy, c, t, seed) {
  ctx.fillStyle = c;
  switch (style) {
    case 'chauve': return;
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
    case 'boucles':
      for (let i = 0; i < 9; i++) {
        const ang = Math.PI + (i / 8) * Math.PI;
        ctx.beginPath(); ctx.arc(Math.cos(ang) * 12, hy - 2 + Math.sin(ang) * 11, 5, 0, 7); ctx.fill();
      }
      return;
    case 'long': case 'tresses': case 'queue':
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 13.5, 9.5, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-13.5, hy - 5); ctx.quadraticCurveTo(-3, hy - 1, 1, hy - 8); ctx.quadraticCurveTo(6, hy - 2, 13.5, hy - 5); ctx.fill();
      if (style === 'long') { ctx.fillRect(-13.5, hy - 5, 3.5, 17); ctx.fillRect(10, hy - 5, 3.5, 17); }
      return;
    case 'chignon':
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 13, 9, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(0, hy - 16, 6, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(-2, hy - 18, 2, 0, 7); ctx.fill();
  }
}

function drawBarbe(ctx, b, hy, c, ouv) {
  ctx.fillStyle = c;
  if (b === 'moustache') {
    ctx.beginPath(); ctx.ellipse(-3, hy + 4.2, 3.6, 1.6, 0.2, 0, 7); ctx.ellipse(3, hy + 4.2, 3.6, 1.6, -0.2, 0, 7); ctx.fill();
  } else if (b === 'bouc') {
    ctx.beginPath(); ctx.moveTo(-3, hy + 9 + ouv); ctx.lineTo(3, hy + 9 + ouv); ctx.lineTo(0, hy + 15 + ouv); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, hy + 4.2, 4.5, 1.4, 0, 0, 7); ctx.fill();
  } else if (b === 'courte' || b === 'longue') {
    const l = b === 'longue' ? 13 : 5;
    ctx.beginPath();
    ctx.moveTo(-12, hy + 1); ctx.quadraticCurveTo(-11, hy + 10 + l, 0, hy + 12 + l + ouv);
    ctx.quadraticCurveTo(11, hy + 10 + l, 12, hy + 1); ctx.lineTo(8, hy + 3);
    ctx.quadraticCurveTo(0, hy + 11, -8, hy + 3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, hy + 4.2, 5, 1.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b2a22'; ctx.beginPath(); ctx.ellipse(0, hy + 7.2, 1.8, 0.6 + ouv * 2, 0, 0, 7); ctx.fill();
  }
}

function drawChapeau(ctx, h, hy, tenue, t, seed, cheveuxStyle, cheveux) {
  switch (h) {
    case 'capuche': {
      ctx.fillStyle = shade(tenue, -0.3);
      ctx.beginPath(); ctx.moveTo(-15, hy + 9);
      ctx.quadraticCurveTo(-17, hy - 18, 0, hy - 19); ctx.quadraticCurveTo(17, hy - 18, 15, hy + 9);
      ctx.lineTo(11, hy + 6); ctx.quadraticCurveTo(12, hy - 12, 0, hy - 12); ctx.quadraticCurveTo(-12, hy - 12, -11, hy + 6);
      ctx.closePath(); ctx.fill();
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
    case 'pointu': {
      const f = Math.sin(t * 1.5 + seed) * 2;
      ctx.fillStyle = '#2d2440';
      ctx.beginPath(); ctx.ellipse(0, hy - 8, 19, 4.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, hy - 9); ctx.quadraticCurveTo(-2, hy - 26, 6 + f, hy - 34); ctx.quadraticCurveTo(4, hy - 20, 10, hy - 9); ctx.fill();
      ctx.fillStyle = '#c9a44c'; ctx.fillRect(-10, hy - 12, 20, 2.5);
      return;
    }
    case 'casque':
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.ellipse(0, hy - 5, 14, 12, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#7d838a'; ctx.fillRect(-15, hy - 6, 30, 3.5); ctx.fillRect(-1.3, hy - 6, 2.6, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-5, hy - 12, 3, 2, -0.5, 0, 7); ctx.fill();
      return;
  }
}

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
      for (let i = 0; i < 3; i++) {
        const h = 11 + Math.sin(t * 14 + i * 2 + seed) * 3 - i * 2.5;
        const w = 5 - i * 1.3;
        ctx.fillStyle = ['#e8531c', '#ffa21f', '#ffe9a0'][i];
        ctx.beginPath(); ctx.moveTo(-w, -19); ctx.quadraticCurveTo(-w, -19 - h * 0.6, Math.sin(t * 9 + i) * 1.5, -19 - h);
        ctx.quadraticCurveTo(w, -19 - h * 0.6, w, -19); ctx.fill();
      }
      ctx.restore();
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
    case 'panier':
      ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y + 4, 7, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#a7783f'; rr(ctx, x - 8, y + 3, 16, 10, 3); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(x - 3, y + 3, 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#e3bd62'; ctx.beginPath(); ctx.arc(x + 3, y + 3, 2.4, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,20,0.5)'; ctx.lineWidth = 0.7;
      for (let i = -6; i <= 6; i += 3) { ctx.beginPath(); ctx.moveTo(x + i, y + 4); ctx.lineTo(x + i, y + 12); ctx.stroke(); }
      return;
    case 'livre':
      ctx.fillStyle = '#4a2a5a'; rr(ctx, x - 6, y - 4, 12, 15, 1.5); ctx.fill();
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(x + 4, y - 3, 1.6, 13);
      ctx.fillStyle = `rgba(200,160,255,${0.6 + Math.sin(t * 2.5 + seed) * 0.3})`;
      ctx.beginPath(); ctx.arc(x - 0.5, y + 3.5, 2.6, 0, 7); ctx.fill();
  }
}
