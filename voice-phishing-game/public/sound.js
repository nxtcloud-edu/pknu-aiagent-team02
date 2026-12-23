// 녹음 파일 없이 브라우저에서 바로 만들어 내는 효과음
let audio;
let hum;
export let muted = false;
export function setMuted(value) {
  muted = value;
  if (hum) hum.gain.value = muted ? 0 : 0.012;
}

function tone(freq, start, length, { type = 'sine', volume = 0.12, to = freq } = {}) {
  if (!audio || muted) return;
  const at = audio.currentTime + start;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.linearRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.01);
  gain.gain.setValueAtTime(volume, at + Math.max(0.01, length - 0.03));
  gain.gain.linearRampToValueAtTime(0, at + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** 첫 클릭에서 불러야 소리가 난다. */
export function wake() {
  if (audio) return audio.resume();
  audio = new AudioContext();
  hum = audio.createGain();
  hum.gain.value = muted ? 0 : 0.012;
  for (const f of [60, 120, 181]) {
    const osc = audio.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    osc.connect(hum);
    osc.start();
  }
  hum.connect(audio.destination);
}
export const sound = {
  step: () => tone(70 + Math.random() * 20, 0, 0.06, { type: 'triangle', volume: 0.07, to: 40 }),
  pick: () => { tone(900, 0, 0.03, { type: 'square', volume: 0.05 }); tone(300, 0.05, 0.04, { type: 'square', volume: 0.05 }); },
  ring: () => { for (const s of [0, 1.1]) { tone(440, s, 0.75, { volume: 0.05 }); tone(480, s, 0.75, { volume: 0.05 }); } },
  doubt: () => tone(180, 0, 0.35, { type: 'sawtooth', volume: 0.05, to: 110 }),
  hangup: () => { for (let i = 0; i < 4; i++) tone(480, 0.25 + i * 0.5, 0.25, { volume: 0.07 }); },
  right: () => { tone(620, 0, 0.1, { volume: 0.08 }); tone(930, 0.1, 0.16, { volume: 0.08 }); },
  wrong: () => tone(200, 0, 0.3, { type: 'square', volume: 0.05, to: 140 }),
  shot: () => {
    if (!audio || muted) return;
    const length = 0.7;
    const noise = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.07));
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = noise;
    gain.gain.value = 0.5;
    source.connect(gain).connect(audio.destination);
    source.start();
    tone(110, 0, 0.3, { volume: 0.35, to: 35 });
    tone(3100, 0.15, 2.6, { volume: 0.012 });
  },
  thud: () => { tone(130, 0, 0.16, { type: 'square', volume: 0.12, to: 42 }); tone(62, 0.02, 0.24, { type: 'triangle', volume: 0.3, to: 30 }); },
  brake: () => { tone(70, 0, 1.5, { type: 'sawtooth', volume: 0.07, to: 130 }); tone(1500, 1.45, 0.5, { type: 'sawtooth', volume: 0.02, to: 1100 }); },
  siren: (level) => { for (let i = 0; i < 5; i++) { tone(650, i * 1.1, 0.55, { type: 'triangle', volume: 0.08 * level, to: 950 }); tone(950, i * 1.1 + 0.55, 0.55, { type: 'triangle', volume: 0.08 * level, to: 650 }); } },
  credits: () => {
    [[220, 262, 330], [175, 220, 262], [196, 247, 294], [165, 208, 247]].forEach((chord, bar) => {
      for (const round of [0, 1]) chord.forEach((f, i) => tone(f, (bar + round * 4) * 4.2 + i * 0.5, 3, { type: 'triangle', volume: 0.028 }));
    });
  },
};
