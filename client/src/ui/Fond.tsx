import { memo } from 'react';
import type { Mode } from '../../../partage/types.ts';

const C = 1000;
const rayons = (n: number) => Array.from({ length: n }, (_, i) => {
  const a = (i * 2 * Math.PI) / n, b = a + Math.PI / n;
  const p = (x: number) => `${(C + 1500 * Math.cos(x)).toFixed(0)} ${(C + 1500 * Math.sin(x)).toFixed(0)}`;
  return `M${C} ${C}L${p(a)}L${p(b)}Z`;
}).join('');

const onde = (r: number, lobes: number, ampli: number, phase: number) => {
  let d = '';
  for (let i = 0; i <= 180; i++) {
    const t = (i / 180) * 2 * Math.PI;
    const q = r + ampli * Math.sin(lobes * t + phase) + ampli * 0.4 * Math.sin((lobes - 2) * t - phase * 1.7);
    d += `${i ? 'L' : 'M'}${(C + q * Math.cos(t)).toFixed(0)} ${(C + q * Math.sin(t)).toFixed(0)}`;
  }
  return `${d}Z`;
};

const PALETTES: Record<Mode, string[]> = {
  classique: ['#0b3a2c', '#0f4a38'],
  extra: ['#2b0b45', '#7a1f8f', '#ff2f86', '#ff7a2e', '#c9f23a', '#4a1170'],
  fusion: ['#4a0f12', '#a3221a', '#ff5a1f', '#ffb52e', '#41e0cf', '#6b1414'],
};

/** Décor de la table : rayons d'étiquette en Classique, ondes psychédéliques pour les modes épicés. */
export const Fond = memo(function Fond({ mode }: { mode: Mode }) {
  const couleurs = PALETTES[mode];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 2000 2000" preserveAspectRatio="xMidYMid slice" className={`absolute top-1/2 left-1/2 h-[220vmax] w-[220vmax] -translate-1/2`}>
        <rect width={2000} height={2000} fill={couleurs[0]} />
        <g className="tourne-lent" style={{ transformOrigin: '1000px 1000px' }}>
          {mode === 'classique' ? <path d={rayons(24)} fill={couleurs[1]} />
            : Array.from({ length: 22 }, (_, i) => 22 - i).map((i) => <path key={i} d={onde(90 + i * 42, 9, 10 + i * 3.4, i * 0.42)} fill={couleurs[i % couleurs.length]} />)}
        </g>
      </svg>
    </div>
  );
});
