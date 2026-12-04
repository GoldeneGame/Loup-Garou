'use strict';
/* Ambiance sonore générée en direct (aucun fichier) : crépitement du feu, vent nocturne,
   hurlements, cloche de l'aube, glas, battement de cœur des loups. */
const Sound = (() => {
  let ac = null, master = null, fireGain = null, windGain = null, on = localStorage.getItem('lg-son') !== '0';
  let crackleTimer = null;

  function noiseBuffer(sec, brown) {
    const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }

  function loop(buf, filterType, freq, gain) {
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = filterType; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(master); src.start();
    return { g, f };
  }

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ac.destination);
    const brown = noiseBuffer(4, true), white = noiseBuffer(2, false);
    fireGain = loop(brown, 'lowpass', 500, 0.35).g;           // grondement du feu
    const wind = loop(white, 'bandpass', 400, 0.0); windGain = wind.g;
    setInterval(() => { wind.f.frequency.setTargetAtTime(250 + Math.random() * 500, ac.currentTime, 1.5); }, 2000);
    const crackle = () => {
      if (on) pop();
      crackleTimer = setTimeout(crackle, 40 + Math.random() * 260);
    };
    crackle();
  }

  function pop() {
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = ac.createBuffer(1, 400, ac.sampleRate);
    const d = src.buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 50);
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200 + Math.random() * 2500;
    const g = ac.createGain(); g.gain.value = 0.05 + Math.random() * 0.18;
    src.connect(f).connect(g).connect(master); src.start(t);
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
    toggle() {
      on = !on; localStorage.setItem('lg-son', on ? '1' : '0');
      if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.2);
      return on;
    },
    nuit(n) {
      if (!ac) return;
      windGain.gain.setTargetAtTime(n ? 0.05 : 0.015, ac.currentTime, 2);
      fireGain.gain.setTargetAtTime(n ? 0.35 : 0.22, ac.currentTime, 2);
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
