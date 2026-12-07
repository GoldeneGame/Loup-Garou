'use strict';
/* Ambiance sonore générée en direct (aucun fichier) : une musique médiévale qui suit la partie
   (luth et bourdon le jour, flûte sombre la nuit, tambour pendant le vote), plus les effets :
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
    jour: { temps: 0.6, gamme: [0, 2, 3, 5, 7, 9, 10], accords: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]], filtre: 1500, densite: 0.55, voix: 'luth', bourdon: 0.05 },
    nuit: { temps: 0.95, gamme: [0, 1, 3, 5, 7, 8, 10], accords: [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-5, -1, 2]], filtre: 650, densite: 0.3, voix: 'flute', bourdon: 0.08 },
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

  function nappe(freqs, t, dur, filtre) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filtre * 0.6; f.Q.value = 0.5;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + dur * 0.3);
    g.gain.setValueAtTime(0.03, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    f.connect(g).connect(musique);
    for (const fr of freqs) for (const d of [-6, 6]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = d;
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
    nappe(acc.map((d) => hz(d - 12)), t0, dur, m.filtre);
    const basse = hz(acc[0] - 24);
    if (m.voix === 'luth') { luth(basse, t0, 0.09, 500); luth(basse, t0 + tp * 4, 0.06, 500); }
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
