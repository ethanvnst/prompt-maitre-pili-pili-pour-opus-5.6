/** Bruitages entièrement synthétisés : aucun fichier audio à charger. */
let ctx: AudioContext | null = null;
let muet = (() => { try { return localStorage.getItem('pili-muet') === '1'; } catch { return false; } })();

export const estMuet = () => muet;
export function basculerSon() {
  muet = !muet;
  try { localStorage.setItem('pili-muet', muet ? '1' : '0'); } catch { /* sans importance */ }
  if (!muet) jouerSon('carte');
  return muet;
}
/** À appeler depuis un geste : les navigateurs bloquent l'audio avant la première interaction. */
export function reveillerSon() {
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* pas d'audio */ }
}

function note(f: number, debut: number, duree: number, type: OscillatorType = 'triangle', gain = 0.18, vers?: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + debut;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (vers) o.frequency.exponentialRampToValueAtTime(vers, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(ctx!.destination);
  o.start(t); o.stop(t + duree + 0.02);
}
function souffle(debut: number, duree: number, frequence: number, gain = 0.25) {
  const n = Math.floor(ctx!.sampleRate * duree), tampon = ctx!.createBuffer(1, n, ctx!.sampleRate), d = tampon.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = tampon; f.type = 'bandpass'; f.frequency.value = frequence; g.gain.value = gain;
  s.connect(f).connect(g).connect(ctx!.destination);
  s.start(ctx!.currentTime + debut);
}

const SONS = {
  carte: () => { souffle(0, 0.09, 2600, 0.5); note(170, 0, 0.07, 'sine', 0.2, 90); },
  distribution: () => { for (let i = 0; i < 6; i++) souffle(i * 0.07, 0.06, 3000 + i * 150, 0.35); },
  mission: () => { [262, 330, 392, 523].forEach((f, i) => note(f, i * 0.08, 0.25)); },
  pari: () => { note(520, 0, 0.08, 'square', 0.05); note(780, 0.06, 0.1, 'square', 0.05); },
  paris_reveles: () => { note(392, 0, 0.12); note(587, 0.1, 0.25); },
  pli: () => { note(523, 0, 0.12); note(659, 0.09, 0.12); note(784, 0.18, 0.28); },
  echange: () => { note(300, 0, 0.22, 'sine', 0.2, 700); note(700, 0.16, 0.22, 'sine', 0.2, 300); },
  special: () => { note(110, 0, 0.45, 'sawtooth', 0.1, 55); note(233, 0.05, 0.4, 'square', 0.05, 180); },
  score: () => { note(440, 0, 0.14); note(370, 0.13, 0.14); note(294, 0.26, 0.35); },
  fin: () => { [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => note(f, i * 0.13, 0.28, 'triangle', 0.2)); },
  tour: () => { note(660, 0, 0.1, 'sine', 0.22); note(990, 0.11, 0.2, 'sine', 0.22); },
  info: () => {},
};
export function jouerSon(nom: keyof typeof SONS) {
  if (muet || !ctx || ctx.state !== 'running') return;
  try { SONS[nom](); } catch { /* un bruitage raté ne doit jamais gêner la partie */ }
}
export const vibrer = (motif: number | number[]) => { try { navigator.vibrate?.(motif); } catch { /* iOS */ } };
