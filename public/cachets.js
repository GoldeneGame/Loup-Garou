'use strict';
/* Cachets de cire médiévaux, un par rôle : galette de cire irrégulière, anneau estampé et emblème en relief.
   cachet(role, taille) renvoie un <svg> sous forme de texte. */

const CIRE = {
  loup_garou: '#9b1c1c',
  loup_blanc: '#ddd6c4',
  villageois: '#b07a2a',
  voyante: '#5b3a8e',
  sorciere: '#2f6b3f',
  chasseur: '#7a4a22',
  cupidon: '#c2456e',
  petite_fille: '#d07a9a',
  voleur: '#3a3a42',
  loup_noir: '#2a2430',
  enfant_sauvage: '#5f7a2e',
  fossoyeur: '#6a645e',
  garde: '#4e5e70',
  bouc_emissaire: '#8a7650',
  mentaliste: '#34508e',
  ange: '#d9c47a',
  joueur_flute: '#2a7a6e',
  maire: '#b8902a',
};

/* Emblèmes dessinés dans une boîte 100 × 100 ; « currentColor » prend la teinte du relief. */
const EMBLEMES = {
  loup_garou: `
    <path fill="currentColor" d="M24 94 L22 64 Q22 44 33 34 L33 14 L43 27 Q51 23 57 19 L80 5 L77 14 L63 25 L77 23 L60 34 Q54 45 57 57 Q61 76 70 94 Z"/>
    <path fill="#000" fill-opacity=".5" d="M42 33 L50 30 L46 36 Z"/>
    <path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M20 52 L13 49 M19 62 L11 62 M21 72 L13 75 M60 62 L67 60 M62 72 L69 73"/>
    <path fill="currentColor" d="M10 94 h80 v4 h-80 Z"/>`,
  loup_blanc: `
    <circle cx="62" cy="38" r="30" fill="currentColor" fill-opacity=".45"/>
    <path fill="currentColor" d="M24 94 L22 64 Q22 44 33 34 L33 14 L43 27 Q51 23 57 19 L80 5 L77 14 L63 25 L77 23 L60 34 Q54 45 57 57 Q61 76 70 94 Z" transform="translate(-6 0)"/>
    <path fill="#000" fill-opacity=".5" d="M36 33 L44 30 L40 36 Z"/>
    <path fill="currentColor" d="M10 94 h80 v4 h-80 Z"/>`,
  loup_noir: `
    <path fill="currentColor" d="M50 90 L36 78 L30 58 L18 16 L38 34 L50 30 L62 34 L82 16 L70 58 L64 78 Z"/>
    <path fill="#000" fill-opacity=".55" d="M33 50 L46 56 L41 61 Z M67 50 L54 56 L59 61 Z"/>
    <path fill="#000" fill-opacity=".55" d="M42 74 L58 74 L50 84 Z"/>
    <path fill="currentColor" d="M44 76 L46 86 L48 76 Z M52 76 L54 86 L56 76 Z"/>
    <path fill="currentColor" d="M50 92 q-5 6 0 9 q5 -3 0 -9 Z"/>`,
  enfant_sauvage: `
    <ellipse cx="50" cy="66" rx="20" ry="17" fill="currentColor"/>
    <ellipse cx="25" cy="44" rx="8" ry="11" fill="currentColor" transform="rotate(-20 25 44)"/>
    <ellipse cx="41" cy="30" rx="8" ry="12" fill="currentColor" transform="rotate(-6 41 30)"/>
    <ellipse cx="59" cy="30" rx="8" ry="12" fill="currentColor" transform="rotate(6 59 30)"/>
    <ellipse cx="75" cy="44" rx="8" ry="11" fill="currentColor" transform="rotate(20 75 44)"/>
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M12 92 Q30 80 50 90 Q70 100 88 86"/>
    <path fill="currentColor" d="M22 86 q-8 -8 -2 -14 q6 6 2 14 Z M78 86 q8 -8 2 -14 q-6 6 -2 14 Z"/>`,
  fossoyeur: `
    <path fill="currentColor" fill-rule="evenodd" d="M44 92 V40 Q44 18 64 18 Q84 18 84 40 V92 Z M58 38 h12 v6 h-12 Z"/>
    <path fill="#000" fill-opacity=".4" d="M61 32 h6 v24 h-6 Z M55 40 h18 v5 h-18 Z"/>
    <path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M14 18 L40 70"/>
    <path fill="currentColor" d="M36 64 L50 58 L56 80 Q50 90 40 86 Z"/>
    <path fill="currentColor" d="M8 14 h14 v5 h-14 Z"/>
    <path fill="currentColor" d="M4 94 Q30 82 50 94 Z"/>`,
  garde: `
    <path fill="currentColor" fill-rule="evenodd" d="M50 6 L86 18 Q88 62 50 94 Q12 62 14 18 Z M50 16 L78 25 Q78 58 50 84 Q22 58 22 25 Z"/>
    <path fill="currentColor" d="M46 24 h8 v22 h16 v8 h-16 v22 h-8 v-22 h-16 v-8 h16 Z"/>`,
  bouc_emissaire: `
    <path fill="currentColor" d="M34 30 Q18 6 6 16 Q20 14 28 36 Z M66 30 Q82 6 94 16 Q80 14 72 36 Z"/>
    <path fill="currentColor" d="M30 34 Q50 24 70 34 L66 62 Q62 80 50 84 Q38 80 34 62 Z"/>
    <path fill="currentColor" d="M22 40 L32 44 L30 50 Z M78 40 L68 44 L70 50 Z"/>
    <path fill="#000" fill-opacity=".5" d="M38 48 L46 50 L40 54 Z M62 48 L54 50 L60 54 Z M45 72 h10 l-5 5 Z"/>
    <path fill="currentColor" d="M44 82 Q50 100 56 82 Z"/>`,
  mentaliste: `
    <path fill="currentColor" d="M30 92 L32 72 Q16 66 18 46 Q20 16 50 14 Q78 14 80 42 L88 58 L80 60 L80 72 Q80 78 70 78 L62 78 L62 92 Z"/>
    <path fill="none" stroke="#000" stroke-opacity=".5" stroke-width="3" stroke-linecap="round" d="M50 46 m0 0 a3 3 0 1 1 3 3 a7 7 0 1 1 -7 -7 a11 11 0 1 1 11 11 a15 15 0 1 1 -15 -15"/>`,
  ange: `
    <ellipse cx="50" cy="16" rx="16" ry="5" fill="none" stroke="currentColor" stroke-width="3.5"/>
    <circle cx="50" cy="36" r="10" fill="currentColor"/>
    <path fill="currentColor" d="M36 92 L42 52 Q50 46 58 52 L64 92 Z"/>
    <path fill="currentColor" d="M42 54 Q20 30 4 40 Q14 46 10 56 Q22 54 20 64 Q32 60 40 70 Z M58 54 Q80 30 96 40 Q86 46 90 56 Q78 54 80 64 Q68 60 60 70 Z"/>`,
  joueur_flute: `
    <path fill="currentColor" d="M14 80 L74 20 L82 28 L22 88 Z"/>
    <circle cx="36" cy="66" r="2.6" fill="#000" fill-opacity=".55"/><circle cx="46" cy="56" r="2.6" fill="#000" fill-opacity=".55"/><circle cx="56" cy="46" r="2.6" fill="#000" fill-opacity=".55"/>
    <path fill="currentColor" d="M60 70 v-24 l16 -5 v24 Z" opacity="0"/>
    <path fill="none" stroke="currentColor" stroke-width="3" d="M66 62 V40 L84 34 V56"/>
    <ellipse cx="62" cy="63" rx="5" ry="4" fill="currentColor"/><ellipse cx="80" cy="57" rx="5" ry="4" fill="currentColor"/>
    <path fill="none" stroke="currentColor" stroke-width="3" d="M24 40 V18 L30 22"/><ellipse cx="20" cy="41" rx="5" ry="4" fill="currentColor"/>`,
  villageois: `
    <path fill="currentColor" d="M47 92 h6 V44 h-6 Z M28 40 h44 v6 H28 Z
      M28 42 V20 l3 -6 l3 6 V42 Z M47 42 V16 l3 -6 l3 6 V42 Z M66 42 V20 l3 -6 l3 6 V42 Z"/>
    <path fill="currentColor" d="M44 60 h12 v4 H44 Z M44 72 h12 v4 H44 Z" opacity=".8"/>`,
  voyante: `
    <path fill="currentColor" fill-rule="evenodd" d="M8 50 Q50 10 92 50 Q50 90 8 50 Z M50 31 A19 19 0 1 0 50 69 A19 19 0 1 0 50 31 Z"/>
    <circle cx="50" cy="50" r="9" fill="currentColor"/>
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M50 6 V16 M26 13 L31 22 M74 13 L69 22 M12 26 L20 31 M88 26 L80 31"/>`,
  sorciere: `
    <path fill="currentColor" d="M42 12 h16 v6 h-3 v16 L74 64 Q80 88 60 88 H40 Q20 88 26 64 L45 34 V18 h-3 Z"/>
    <path fill="#000" fill-opacity=".35" d="M31 62 Q50 56 69 62 L72 70 Q74 82 60 82 H40 Q26 82 28 70 Z"/>
    <circle cx="44" cy="70" r="3.5" fill="currentColor"/><circle cx="56" cy="64" r="2.5" fill="currentColor"/><circle cx="53" cy="75" r="2" fill="currentColor"/>`,
  chasseur: `
    <path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M30 10 Q80 50 30 90"/>
    <path fill="none" stroke="currentColor" stroke-width="2" d="M30 10 L30 90"/>
    <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M14 50 H80"/>
    <path fill="currentColor" d="M92 50 L76 41 L79 50 L76 59 Z M14 50 L6 42 H12 L20 50 L12 58 H6 Z"/>`,
  cupidon: `
    <path fill="currentColor" d="M50 84 L20 54 Q8 40 18 27 Q30 15 44 25 L50 31 L56 25 Q70 15 82 27 Q92 40 80 54 Z"/>
    <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M8 80 L88 20"/>
    <path fill="currentColor" d="M94 15 L78 19 L84 27 Z M8 80 L4 72 L10 70 L14 76 L12 84 L4 86 Z"/>`,
  petite_fille: `
    <path fill="currentColor" fill-rule="evenodd" d="M14 92 Q14 30 50 10 Q86 30 86 92 Z M50 30 A20 22 0 1 0 50 74 A20 22 0 1 0 50 30 Z"/>
    <path fill="currentColor" fill-rule="evenodd" d="M50 40 A8 8 0 1 0 50 56 A8 8 0 1 0 50 40 Z M50 45 A3 3 0 1 1 50 51 A3 3 0 1 1 50 45 Z"/>
    <path fill="currentColor" d="M46 55 h8 l3 14 h-14 Z"/>`,
  voleur: `
    <path fill="currentColor" fill-rule="evenodd" d="M6 46 Q10 30 30 32 Q42 34 50 40 Q58 34 70 32 Q90 30 94 46 Q92 64 72 64 Q58 62 50 54 Q42 62 28 64 Q8 64 6 46 Z
      M20 46 Q24 38 34 41 Q40 44 39 49 Q30 54 22 51 Z M80 46 Q76 38 66 41 Q60 44 61 49 Q70 54 78 51 Z"/>
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 46 Q2 60 8 72 M94 46 Q98 60 92 72"/>
    <path fill="currentColor" d="M38 74 h24 l-4 14 h-16 Z M47 70 h6 v6 h-6 Z" opacity=".85"/>`,
  maire: `
    <path fill="currentColor" d="M14 74 L10 30 L30 50 L50 18 L70 50 L90 30 L86 74 Z M14 78 h72 v10 H14 Z"/>
    <circle cx="50" cy="16" r="5" fill="currentColor"/><circle cx="10" cy="28" r="4" fill="currentColor"/><circle cx="90" cy="28" r="4" fill="currentColor"/>`,
};

function teinte(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

let cachetId = 0;
function cachet(role, taille = 160) {
  const base = CIRE[role] || '#7a2a2a';
  const emb = EMBLEMES[role] || EMBLEMES.villageois;
  const id = 'cc' + (++cachetId);
  // galette de cire : bord ondulé, toujours le même pour un rôle donné
  let graine = [...role].reduce((a, c) => a + c.charCodeAt(0), 0);
  const alea = () => ((graine = (graine * 9301 + 49297) % 233280) / 233280);
  const pts = [];
  const N = 22;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 54 + alea() * 5 - (i % 2 ? 2.5 : 0);
    pts.push([60 + Math.cos(a) * r, 60 + Math.sin(a) * r]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < N; i++) {
    const p = pts[i], q = pts[(i + 1) % N];
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const ang = Math.atan2(my - 60, mx - 60), bosse = 2.5 + alea() * 3;
    d += ` Q${(mx + Math.cos(ang) * bosse).toFixed(1)} ${(my + Math.sin(ang) * bosse).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  }
  // une coulure de cire
  const coulure = `M${70 + alea() * 10} 108 q6 10 -2 14 q-8 -2 -4 -14 Z`;
  const clair = teinte(base, 0.35), sombre = teinte(base, -0.45), moyen = teinte(base, -0.12), relief0 = teinte(base, 0.06);
  const relief = (x, y, c) => `<g transform="translate(${30 + x} ${30 + y}) scale(.6)" color="${c}">${emb}</g>`;
  return `<svg class="cachet" viewBox="0 0 120 130" width="${taille}" height="${taille * 130 / 120}" aria-hidden="true">
  <defs>
    <radialGradient id="${id}g" cx="38%" cy="32%" r="75%">
      <stop offset="0" stop-color="${clair}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${sombre}"/>
    </radialGradient>
    <radialGradient id="${id}i" cx="60%" cy="65%" r="70%">
      <stop offset="0" stop-color="${moyen}"/><stop offset="1" stop-color="${teinte(base, -0.3)}"/>
    </radialGradient>
  </defs>
  <path d="${coulure}" fill="${sombre}"/>
  <path d="${d}" fill="${sombre}" transform="translate(2 4)" opacity=".55"/>
  <path d="${d}" fill="url(#${id}g)"/>
  <circle cx="60" cy="60" r="40" fill="url(#${id}i)"/>
  <circle cx="60" cy="60" r="40" fill="none" stroke="${sombre}" stroke-width="3"/>
  <circle cx="60.8" cy="61.2" r="43" fill="none" stroke="${clair}" stroke-width="1.6" opacity=".7"/>
  <circle cx="60" cy="60" r="44.5" fill="none" stroke="${sombre}" stroke-width="1.2" stroke-dasharray="2 3" opacity=".8"/>
  ${relief(1.3, 1.6, sombre)}
  ${relief(-1, -1.2, clair)}
  ${relief(0, 0, relief0)}
  <ellipse cx="44" cy="30" rx="16" ry="7" fill="#fff" opacity=".18" transform="rotate(-25 44 30)"/>
</svg>`;
}
