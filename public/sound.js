'use strict';
/* Ambiance sonore générée en direct (aucun fichier) : une musique médiévale qui suit la partie
   (harpe, pipeau et oiseaux le jour, flûte sombre la nuit, luth et tambour pendant le vote), plus les effets :
   hurlements, cloche de l'aube, glas, battement de cœur des loups. */
const Sound = (() => {
  let ac = null, master = null, musique = null, reverb = null, bourdon = null;
  let on = localStorage.getItem('lg-son') !== '0';
  let volMusique = Math.max(0, Math.min(1, parseFloat(localStorage.getItem('lg-musique') ?? '1') || 0));
  let mode = 'jour', prochaineMesure = 0, mesure = 0, note = 4;

  const RE = 146.83; // ré, tonique du village
  const hz = (demi) => RE * Math.pow(2, demi / 12);
  // chaque ambiance : tempo (s par temps), gamme, accords (demi-tons depuis ré), couleur, instrument
  const MODES = {
    // le jour : un village paisible — ré majeur, harpe et pipeau, nappe feutrée, oiseaux au loin
    jour: { temps: 0.78, gamme: [0, 2, 4, 5, 7, 9, 11], accords: [[0, 4, 7], [-7, -3, 0], [-3, 0, 4], [-5, -1, 2]], filtre: 1100, densite: 0.38, voix: 'harpe', bourdon: 0.012, doux: true, oiseaux: true },
    // la nuit : suspense — phrygien, accords qui grincent, cordes en trémolo, cœur qui bat, loups qui rôdent
    nuit: { temps: 1.05, gamme: [0, 1, 3, 5, 7, 8, 10], accords: [[0, 3, 7], [1, 5, 8], [0, 3, 6], [-5, -2, 1]], filtre: 600, densite: 0.2, voix: 'flute', bourdon: 0.1, suspense: true },
    vote: { temps: 0.5, gamme: [0, 2, 3, 5, 7, 8, 11], accords: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-5, -1, 2]], filtre: 1000, densite: 0.45, voix: 'luth', bourdon: 0.07, tambour: true },
  };

  function impulsion(sec) {
    const b = ac.createBuffer(2, ac.sampleRate * sec, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    return b;
  }

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ac.destination);
    reverb = ac.createConvolver(); reverb.buffer = impulsion(3.5);
    const retour = ac.createGain(); retour.gain.value = 0.5;
    reverb.connect(retour).connect(master);
    musique = ac.createGain(); musique.gain.value = 0.45 * volMusique;
    musique.connect(master); musique.connect(reverb);
    // bourdon de vielle : ré et la graves, filtrés, qui respirent lentement
    const filtre = ac.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 400;
    const g = ac.createGain(); g.gain.value = 0;
    for (const [f, d] of [[RE / 2, -4], [RE / 2, 4], [RE * 0.75, 0]]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d;
      o.connect(filtre); o.start();
    }
    const lfo = ac.createOscillator(), prof = ac.createGain();
    lfo.frequency.value = 0.07; prof.gain.value = 120; lfo.connect(prof).connect(filtre.frequency); lfo.start();
    filtre.connect(g).connect(musique);
    bourdon = { g, filtre };
    appliquerMode();
    prochaineMesure = ac.currentTime + 0.3;
    setInterval(planifier, 250);
  }

  function appliquerMode() {
    if (!ac) return;
    const m = MODES[mode];
    bourdon.g.gain.setTargetAtTime(m.bourdon, ac.currentTime, 2);
    bourdon.filtre.frequency.setTargetAtTime(mode === 'nuit' ? 260 : 420, ac.currentTime, 2);
  }

  // ------------------------------------------------------------- instruments
  function env(t, att, vol, dur) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }

  function nappe(freqs, t, dur, filtre, doux = false) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filtre * (doux ? 0.5 : 0.6); f.Q.value = 0.5;
    const g = ac.createGain(), vol = doux ? 0.022 : 0.03;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    f.connect(g).connect(musique);
    for (const fr of freqs) for (const d of [-6, 6]) {
      const o = ac.createOscillator(); o.type = doux ? 'triangle' : 'sawtooth'; o.frequency.value = fr; o.detune.value = d;
      o.connect(f); o.start(t); o.stop(t + dur + 0.7);
    }
  }

  function luth(fr, t, vol, filtre) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(filtre * 2.5, t); f.frequency.exponentialRampToValueAtTime(filtre * 0.4, t + 0.5);
    const g = env(t, 0.005, vol, 1.6);
    f.connect(g).connect(musique);
    for (const [type, mul, v] of [['triangle', 1, 1], ['sawtooth', 1, 0.35], ['sine', 2, 0.25]]) {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = fr * mul;
      const gv = ac.createGain(); gv.gain.value = v;
      o.connect(gv).connect(f); o.start(t); o.stop(t + 1.7);
    }
  }

  /** Corde pincée douce, longue résonance : la harpe du jour. */
  function harpe(fr, t, vol) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; f.Q.value = 0.3;
    const g = env(t, 0.008, vol, 2.6);
    f.connect(g).connect(musique);
    for (const [type, mul, v] of [['sine', 1, 1], ['triangle', 2, 0.18], ['sine', 3, 0.06]]) {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = fr * mul;
      const gv = ac.createGain(); gv.gain.value = v;
      o.connect(gv).connect(f); o.start(t); o.stop(t + 2.7);
    }
  }

  /** Quelques gazouillis d'oiseau, au loin. */
  function oiseau(t) {
    const base = 2300 + Math.random() * 1400, n = 2 + (Math.random() * 4 | 0);
    for (let i = 0; i < n; i++) {
      const ti = t + i * (0.09 + Math.random() * 0.07);
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), ti);
      o.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * 0.35), ti + 0.06);
      const g = env(ti, 0.01, 0.012, 0.09);
      o.connect(g).connect(musique); o.start(ti); o.stop(ti + 0.1);
    }
  }

  // ------------------------------------------------------------- la nuit qui fait peur
  let bruitBuf = null;
  function bruit() {
    if (!bruitBuf) {
      bruitBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = bruitBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource(); s.buffer = bruitBuf; s.loop = true;
    return s;
  }

  /** Cordes graves en trémolo sur une seconde mineure, qui enflent : la tension monte. */
  function tremolo(freqs, t, dur) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.026, t + dur * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3);
    const mod = ac.createGain(); mod.gain.value = 0.5;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 7; lg.gain.value = 0.5;
    lfo.connect(lg).connect(mod.gain);
    f.connect(mod).connect(g).connect(musique);
    for (const fr of freqs) for (const d of [-8, 8]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = d;
      o.connect(f); o.start(t); o.stop(t + dur + 0.4);
    }
    lfo.start(t); lfo.stop(t + dur + 0.4);
  }

  /** Un battement sourd, comme un cœur qui cogne dans la poitrine. */
  function pulsation(t, vol) {
    for (const [dt, v] of [[0, vol], [0.27, vol * 0.65]]) {
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(58, t + dt); o.frequency.exponentialRampToValueAtTime(36, t + dt + 0.3);
      const g = env(t + dt, 0.01, v, 0.4);
      o.connect(g).connect(musique); o.start(t + dt); o.stop(t + dt + 0.45);
    }
  }

  /** Un loup-garou hurle au loin, étouffé par la forêt. */
  function hurlementLointain(t) {
    const base = 250 + Math.random() * 90, dur = 3 + Math.random() * 1.5;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.5);
    g.gain.setValueAtTime(0.05, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(musique);
    for (const [type, mul, v] of [['sawtooth', 1, 0.35], ['sine', 2, 0.6], ['sine', 1, 0.5]]) {
      const o = ac.createOscillator(); o.type = type;
      const fr = o.frequency, b = base * mul;
      fr.setValueAtTime(b, t); fr.linearRampToValueAtTime(b * 1.5, t + 0.7);
      fr.linearRampToValueAtTime(b * 1.42, t + dur * 0.7); fr.linearRampToValueAtTime(b * 0.85, t + dur);
      const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 5.5; vg.gain.value = b * 0.012;
      vib.connect(vg).connect(fr);
      const gv = ac.createGain(); gv.gain.value = v;
      o.connect(gv).connect(f);
      for (const x of [o, vib]) { x.start(t); x.stop(t + dur + 0.1); }
    }
  }

  /** Un grognement rauque, tout proche, dans l'ombre. */
  function grognement(t) {
    const dur = 1.2 + Math.random() * 0.8;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 170; f.Q.value = 2.5;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.25);
    g.gain.setValueAtTime(0.11, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(musique);
    const n = bruit(), ng = ac.createGain(); ng.gain.value = 0.6; n.connect(ng).connect(f);
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 62 + Math.random() * 18;
    const wob = ac.createOscillator(), wg = ac.createGain(); wob.frequency.value = 11 + Math.random() * 6; wg.gain.value = 9;
    wob.connect(wg).connect(o.frequency);
    // le grondement monte et retombe, comme une respiration de bête
    const am = ac.createGain(); am.gain.value = 0.6;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 2.2; lg.gain.value = 0.4;
    lfo.connect(lg).connect(am.gain);
    o.connect(am).connect(f);
    for (const x of [n, o, wob, lfo]) { x.start(t); x.stop(t + dur + 0.1); }
  }

  /** Le vent qui siffle entre les maisons. */
  function vent(t, dur) {
    const n = bruit();
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(760, t + dur * 0.5); f.frequency.linearRampToValueAtTime(300, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + dur * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(musique); n.start(t); n.stop(t + dur + 0.1);
  }

  /** Une chouette, quelque part dans un arbre. */
  function hibou(t) {
    for (const [dt, d] of [[0, 0.32], [0.55, 0.5]]) {
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(400, t + dt); o.frequency.linearRampToValueAtTime(355, t + dt + d);
      const g = env(t + dt, 0.05, 0.022, d + 0.05);
      o.connect(g).connect(musique); o.start(t + dt); o.stop(t + dt + d + 0.1);
    }
  }

  function flute(fr, t, dur, vol) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
    const vib = ac.createOscillator(), vg = ac.createGain();
    vib.frequency.value = 5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(fr * 0.012, t + dur * 0.5);
    vib.connect(vg).connect(o.frequency);
    const h = ac.createOscillator(); h.type = 'triangle'; h.frequency.value = fr * 2;
    const hg = ac.createGain(); hg.gain.value = 0.08;
    const g = env(t, 0.18, vol, dur);
    o.connect(g); h.connect(hg).connect(g); g.connect(musique);
    for (const x of [o, vib, h]) { x.start(t); x.stop(t + dur + 0.1); }
  }

  function tambour(t, vol) {
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.35);
    const g = env(t, 0.004, vol, 0.5);
    o.connect(g).connect(musique); o.start(t); o.stop(t + 0.55);
  }

  // ------------------------------------------------------------- composition
  function planifier() {
    if (!ac) return;
    while (prochaineMesure < ac.currentTime + 1.2) {
      composerMesure(prochaineMesure);
      prochaineMesure += MODES[mode].temps * 8;
    }
  }

  /** Une mesure de huit temps : nappe sur l'accord, basse, mélodie errante dans la gamme. */
  function composerMesure(t0) {
    const m = MODES[mode], tp = m.temps, dur = tp * 8;
    const acc = m.accords[mesure % m.accords.length];
    mesure++;
    if (!on) return;
    nappe(acc.map((d) => hz(d - 12)), t0, dur, m.filtre, m.doux);
    const basse = hz(acc[0] - 24);
    if (m.voix === 'luth') { luth(basse, t0, 0.09, 500); luth(basse, t0 + tp * 4, 0.06, 500); }
    if (m.voix === 'harpe') {
      // arpège tranquille de l'accord, à la main gauche
      harpe(basse, t0, 0.07);
      acc.forEach((d, i) => harpe(hz(d - 12), t0 + (2 + i) * tp, 0.035));
    }
    if (m.oiseaux && Math.random() < 0.55) oiseau(t0 + Math.random() * dur);
    if (m.suspense) {
      tremolo([hz(acc[0] - 24), hz(acc[0] - 23)], t0, dur);
      pulsation(t0, 0.13); pulsation(t0 + tp * 4, 0.1);
      // la forêt n'est jamais tout à fait silencieuse…
      const quand = () => t0 + Math.random() * dur * 0.7;
      const r = Math.random();
      if (r < 0.3) hurlementLointain(quand());
      else if (r < 0.55) grognement(quand());
      if (Math.random() < 0.35) vent(t0 + Math.random() * dur * 0.4, 4 + Math.random() * 3);
      if (Math.random() < 0.15) hibou(quand());
    }
    if (m.tambour) for (const b of [0, 3, 6]) tambour(t0 + b * tp, b ? 0.18 : 0.28);
    const deg = m.gamme.length;
    for (let b = 0; b < 8; b++) {
      const fort = b % 4 === 0;
      if (Math.random() > (fort ? m.densite + 0.25 : m.densite)) continue;
      // marche aléatoire, attirée vers les notes de l'accord sur les temps forts
      note += [-2, -1, -1, 0, 1, 1, 2][Math.random() * 7 | 0];
      note = Math.max(0, Math.min(deg + 5, note));
      let demi = m.gamme[note % deg] + 12 * Math.floor(note / deg);
      if (fort) {
        const cible = acc.map((d) => ((d % 12) + 12) % 12);
        const proche = cible.reduce((a, c) => Math.abs(c - (demi % 12)) < Math.abs(a - (demi % 12)) ? c : a);
        demi = demi - (demi % 12) + proche;
      }
      const fr = hz(demi);
      if (m.voix === 'flute') {
        flute(fr, t0 + b * tp, tp * (fort ? 3 : 1.8), 0.05);
        b += fort ? 2 : 1;
      } else if (m.voix === 'harpe') {
        // la mélodie à la harpe, et parfois un pipeau qui chante une phrase plus longue
        if (Math.random() < 0.25) { flute(fr * 2, t0 + b * tp, tp * 2.5, 0.022); b += 1; }
        else harpe(fr * 2, t0 + b * tp, 0.045);
      } else {
        luth(fr, t0 + b * tp, 0.07, m.filtre);
        if (Math.random() < 0.3 && b < 7) luth(fr * (Math.random() < 0.5 ? 1.122 : 0.891), t0 + (b + 0.5) * tp, 0.04, m.filtre);
      }
    }
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, when = 0, glide = null) {
    const t = ac.currentTime + when;
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide) glide(o.frequency, t);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    start,
    get on() { return on; },
    /** Volume de la musique seule (0 à 1), les effets gardent le leur. */
    get musique() { return volMusique; },
    setMusique(v) {
      volMusique = Math.max(0, Math.min(1, v));
      localStorage.setItem('lg-musique', String(volMusique));
      if (musique) musique.gain.setTargetAtTime(0.45 * volMusique, ac.currentTime, 0.1);
    },
    toggle() {
      on = !on; localStorage.setItem('lg-son', on ? '1' : '0');
      if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.2);
      return on;
    },
    /** Change l'ambiance musicale : 'jour', 'nuit' ou 'vote'. Elle bascule à la mesure suivante. */
    ambiance(m) {
      if (!MODES[m] || m === mode) return;
      mode = m; appliquerMode();
    },
    hurlement() {
      if (!ac) return;
      const voix = (when, base, vol) => {
        tone(base, 3.2, 'sawtooth', vol * 0.25, when, (f, t) => {
          f.linearRampToValueAtTime(base * 1.5, t + 0.6); f.linearRampToValueAtTime(base * 1.45, t + 2.2); f.linearRampToValueAtTime(base * 0.9, t + 3.2);
        });
        tone(base * 2, 3.2, 'sine', vol * 0.3, when, (f, t) => {
          f.linearRampToValueAtTime(base * 3, t + 0.6); f.linearRampToValueAtTime(base * 2.9, t + 2.2); f.linearRampToValueAtTime(base * 1.8, t + 3.2);
        });
      };
      voix(0, 300, 0.5); voix(0.7, 340, 0.35); voix(1.6, 270, 0.25);
    },
    cloche() {
      if (!ac) return;
      for (const [w, f] of [[0, 523], [0.9, 523], [1.8, 392]]) {
        tone(f, 2.5, 'sine', 0.22, w); tone(f * 2.76, 1.2, 'sine', 0.06, w); tone(f * 5.4, 0.6, 'sine', 0.03, w);
      }
    },
    glas() {
      if (!ac) return;
      tone(110, 3, 'sine', 0.4); tone(220, 2.5, 'triangle', 0.12); tone(55, 3.5, 'sine', 0.3, 0.05);
    },
    mystere() {
      if (!ac) return;
      [0, 0.25, 0.5, 0.75].forEach((w, i) => tone([660, 830, 990, 1245][i], 1.4, 'sine', 0.06, w));
    },
    coeur() {
      if (!ac) return;
      for (let i = 0; i < 4; i++) { tone(60, 0.25, 'sine', 0.5, i * 0.9); tone(55, 0.25, 'sine', 0.4, i * 0.9 + 0.22); }
    },
    clic() { if (ac && on) tone(880, 0.08, 'triangle', 0.05); },
    victoire(bon) {
      if (!ac) return;
      const notes = bon ? [523, 659, 784, 1046] : [392, 349, 311, 262];
      notes.forEach((f, i) => tone(f, 1.2, 'triangle', 0.15, i * 0.28));
    },
  };
})();
