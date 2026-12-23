import { memo } from 'react';

export const ENCRE = '#1a1210';
export const CRAIE = '#fff2d8';

/** Couleur de maturité d'un piment : vert à 1, jaune au milieu, écarlate puis bordeaux vers 55. */
const ETAPES: [number, [number, number, number]][] = [
  [0, [24, 104, 66]], [12, [86, 152, 52]], [23, [226, 180, 34]], [34, [240, 128, 28]], [45, [226, 52, 36]], [56, [150, 16, 44]],
];
export function maturite(v: number): string {
  for (let i = 1; i < ETAPES.length; i++) {
    const [b, cb] = ETAPES[i];
    if (v <= b) {
      const [a, ca] = ETAPES[i - 1];
      const t = (v - a) / (b - a);
      return `rgb(${ca.map((x, k) => Math.round(x + (cb[k] - x) * t)).join(',')})`;
    }
  }
  return 'rgb(150,16,44)';
}

type Pt = [number, number];
const lisser = (pts: Pt[]) => {
  const n = pts.length;
  let d = `M${pts[0].map((x) => x.toFixed(1)).join(' ')}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c.map((x) => x.toFixed(1)).join(' ')} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d}Z`;
};

/** Corps de piment tracé le long d'une courbe ; `s` fait varier la silhouette d'une carte à l'autre. */
function corps(s: number) {
  const cote = s % 2 ? 1 : -1;
  const h = (k: number) => Math.abs(Math.sin(s * k * 12.9898) * 43758.5453) % 1;
  const large = 17 + h(1) * 5;
  const bout: Pt = [50 + cote * (12 + h(2) * 18), 92 - h(3) * 5];
  const ctrl: Pt = [50 - cote * (4 + h(4) * 9), 62];
  const axe = (t: number): Pt => [
    (1 - t) ** 2 * 50 + 2 * (1 - t) * t * ctrl[0] + t * t * bout[0],
    (1 - t) ** 2 * 27 + 2 * (1 - t) * t * ctrl[1] + t * t * bout[1],
  ];
  const gauche: Pt[] = [], droite: Pt[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const [x, y] = axe(t);
    const [x2, y2] = axe(Math.min(1, t + 0.02)); const [x1, y1] = axe(Math.max(0, t - 0.02));
    const l = Math.hypot(x2 - x1, y2 - y1) || 1;
    const w = large * Math.min(1, 0.72 + t * 1.6) * Math.pow(1 - t, 0.62);
    gauche.push([x + ((y2 - y1) / l) * w, y - ((x2 - x1) / l) * w]);
    droite.push([x - ((y2 - y1) / l) * w, y + ((x2 - x1) / l) * w]);
  }
  return { d: lisser([...gauche, ...droite.reverse().slice(1)]), cote, reflet: [axe(0.12), axe(0.4), axe(0.66)] as Pt[], large };
}

export type Humeur = 'dodo' | 'calme' | 'malin' | 'sueur' | 'rage' | 'feu' | 'muet' | 'fou';
export const humeurDe = (v: number): Humeur =>
  v >= 50 ? 'feu' : v >= 40 ? 'rage' : v >= 30 ? 'sueur' : v >= 20 ? 'malin' : v >= 10 ? 'calme' : 'dodo';

function Visage({ humeur }: { humeur: Humeur }) {
  const trait = { fill: 'none', stroke: ENCRE, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const oeil = (x: number, r = 4.6, p = 2) => <g><circle cx={x} cy={43} r={r} fill="#fff" stroke={ENCRE} strokeWidth={2} /><circle cx={x + 0.6} cy={43.6} r={p} fill={ENCRE} /></g>;
  switch (humeur) {
    case 'dodo': return <g {...trait}><path d="M39 43q3.5 3.5 7 0M54 43q3.5 3.5 7 0M46.500 52q3.500 2.500 7 0" /></g>;
    case 'calme': return <g><circle cx={43} cy={43} r={2.6} fill={ENCRE} /><circle cx={57} cy={43} r={2.6} fill={ENCRE} /><path {...trait} d="M44 50q6 6 12 0" /></g>;
    case 'malin': return <g>{oeil(43)}{oeil(57)}<path {...trait} d="M37.500 40.500h11M51.500 40.500h11M45 52q7 4 12-2" /></g>;
    case 'sueur': return <g>{oeil(43, 5.4, 1.7)}{oeil(57, 5.4, 1.7)}<path {...trait} d="M44 54.500q3-3 6 0t6 0" /><path d="M69 30q5 7 0 10q-5-3 0-10Z" fill="#7fd3f2" stroke={ENCRE} strokeWidth={1.6} /></g>;
    case 'rage': return <g>{oeil(43)}{oeil(57)}<path {...trait} strokeWidth={3.2} d="M36.500 36l10 4.500M63.500 36l-10 4.500" /><rect x={43} y={51} width={14} height={6} rx={2} fill="#fff" stroke={ENCRE} strokeWidth={2} /><path {...trait} strokeWidth={1.6} d="M47.700 51v6M52.300 51v6" /></g>;
    case 'feu': return <g>{oeil(43, 5.6, 2.2)}{oeil(57, 5.6, 2.2)}<path {...trait} strokeWidth={3} d="M36 35l9 3M64 35l-9 3" /><path d="M41 51h18q-1 10-9 10t-9-10Z" fill={ENCRE} /><path d="M45 57.500q5-3 10 0q-2 3-5 3t-5-3Z" fill="#ff7a5c" /></g>;
    case 'muet': return <g>{oeil(43, 5.2)}{oeil(57, 5.2)}<path d="M40 50l20 6M60 50l-20 6" stroke={ENCRE} strokeWidth={7.500} strokeLinecap="round" /><path d="M40 50l20 6M60 50l-20 6" stroke={CRAIE} strokeWidth={4} strokeLinecap="round" /></g>;
    case 'fou': return <g>{oeil(43, 6, 1.6)}{oeil(57, 4, 2)}<path d="M41 51q9 11 18 0Z" fill="#fff" stroke={ENCRE} strokeWidth={2.2} strokeLinejoin="round" /></g>;
  }
}

/** Contenu à placer dans un <svg> ou un <g>, repère 100 × 100. */
export const PimentForme = memo(function PimentForme({ graine, couleur, humeur, tige = '#2f7a45' }: {
  graine: number; couleur: string; humeur: Humeur; tige?: string;
}) {
  const { d, reflet, large, cote } = corps(graine);
  return (
    <g strokeLinejoin="round">
      {humeur === 'feu' && (
        <g stroke={ENCRE} strokeWidth={2.5}>
          <path d="M22 64C12 44 26 38 24 20C36 28 34 34 40 16C46 6 50 10 50 2C60 10 58 20 62 26C66 22 68 16 74 14C72 30 90 42 78 66Z" fill="#ff9a1f" />
          <path d="M32 58C26 46 36 42 36 32C44 34 44 28 50 18C56 28 58 34 64 34C64 44 74 48 68 60Z" fill="#ffd83d" />
        </g>
      )}
      <path d={d} fill={couleur} stroke={ENCRE} strokeWidth={3.4} />
      <path d={`M${reflet[0][0] + cote * large * 0.55} ${reflet[0][1] + 4}Q${reflet[1][0] + cote * large * 0.62} ${reflet[1][1]} ${reflet[2][0] + cote * large * 0.3} ${reflet[2][1]}`}
        fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={3.2} strokeLinecap="round" />
      <path d={`M50 21C49 13 ${50 + cote * 6} 10 ${50 + cote * 9} 7`} fill="none" stroke={ENCRE} strokeWidth={8.4} strokeLinecap="round" />
      <path d={`M50 21C49 13 ${50 + cote * 6} 10 ${50 + cote * 9} 7`} fill="none" stroke={tige} strokeWidth={4.2} strokeLinecap="round" />
      <path d="M32 27C34 17 43 18 50 18C57 18 66 17 68 27C63 25 61 32 56 28C54 34 47 34 45 28C40 32 37 25 32 27Z" fill={tige} stroke={ENCRE} strokeWidth={2.8} />
      <Visage humeur={humeur} />
    </g>
  );
});

/** Pictogramme de Pili (la pénalité). */
export function PiliIcone({ taille = 18, plein = true, className }: { taille?: number | string; plein?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} style={{ width: taille, height: taille, flex: 'none' }} aria-hidden="true">
      <path d="M8.500 5C4 5 2.800 8.500 4.200 11.500C6 15.500 11 18 17.500 17.200C13.500 15 13 12 12.800 8.500C12.600 6 11 5 8.500 5Z"
        fill={plein ? 'var(--color-vif)' : 'none'} stroke={plein ? ENCRE : 'currentColor'} strokeWidth={1.4} strokeOpacity={plein ? 1 : 0.55} />
      <path d="M9 5.500C9 3.500 10.500 2.200 12.500 2" fill="none" stroke={plein ? '#58b368' : 'currentColor'} strokeOpacity={plein ? 1 : 0.55} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

const AVATARS: { nom: string; fond: string; corps: string; humeur: Humeur; graine: number; plus: React.ReactNode }[] = [
  { nom: 'Coco', fond: '#ffc42e', corps: '#e8392b', humeur: 'malin', graine: 3, plus: <path d="M30 20q20-18 40 0l4 5q-24-9-48 0Z" fill="#2459c9" stroke={ENCRE} strokeWidth={2.600} /> },
  { nom: 'Pépin', fond: '#f58fb4', corps: '#4f9a3c', humeur: 'calme', graine: 6, plus: <g fill="none" stroke={ENCRE} strokeWidth={2.800}><circle cx={42} cy={43} r={8} fill="#ffffff66" /><circle cx={58} cy={43} r={8} fill="#ffffff66" /></g> },
  { nom: 'Braise', fond: '#64c7e8', corps: '#f0801c', humeur: 'fou', graine: 9, plus: <path d="M32 33q18-7 36 0l-1 5q-17-6-34 0ZM67 34l12-4l-3 8l5 5l-12-3Z" fill="#c8202f" stroke={ENCRE} strokeWidth={2.200} /> },
  { nom: 'Moka', fond: '#c9f23a', corps: '#6d2d80', humeur: 'rage', graine: 2, plus: <path d="M38 49q6-5 12 0q6-5 12 0q-6 5-12 1q-6 4-12-1Z" fill={ENCRE} /> },
  { nom: 'Safran', fond: '#8f6bea', corps: '#f6c62f', humeur: 'dodo', graine: 5, plus: <g><path d="M50 14q-14-15-28 2q14 12 27 3Z" fill="#fff" stroke={ENCRE} strokeWidth={2.400} /><path d="M50 14q14-15 28 2q-14 12-27 3Z" fill="#fff" stroke={ENCRE} strokeWidth={2.400} /></g> },
  { nom: 'Griotte', fond: '#ff8a4c', corps: '#a3122f', humeur: 'sueur', graine: 8, plus: <g><circle cx={31} cy={22} r={6} fill="#ffd83d" stroke={ENCRE} strokeWidth={2.200} />{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={31 + 8 * Math.cos(a / 57.3)} cy={22 + 8 * Math.sin(a / 57.3)} r={5} fill="#fff" stroke={ENCRE} strokeWidth={1.800} />)}<circle cx={31} cy={22} r={4.500} fill="#ffd83d" /></g> },
  { nom: 'Cactus', fond: '#f2e3c2', corps: '#1d8f7c', humeur: 'malin', graine: 11, plus: <path d="M18 24q32 9 64 0q-6-4-17-5q-3-15-15-15t-15 15q-11 1-17 5Z" fill="#c98a3d" stroke={ENCRE} strokeWidth={2.600} /> },
  { nom: 'Fumée', fond: '#3fbf8a', corps: '#e9dcc4', humeur: 'feu', graine: 4, plus: null },
];
export const NOMS_AVATARS = AVATARS.map((a) => a.nom);

export const Avatar = memo(function Avatar({ n, taille = 48, className }: { n: number; taille?: number | string; className?: string }) {
  const a = AVATARS[n % AVATARS.length];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" style={{ flex: 'none', width: taille, height: 'auto', aspectRatio: '1' }}>
      <clipPath id={`rond${n}`}><circle cx={50} cy={50} r={47} /></clipPath>
      <circle cx={50} cy={50} r={47} fill={a.fond} />
      <g clipPath={`url(#rond${n})`}><g transform="translate(-10 0) scale(1.200)"><PimentForme graine={a.graine} couleur={a.corps} humeur={a.humeur} />{a.plus}</g></g>
      <circle cx={50} cy={50} r={47} fill="none" stroke={ENCRE} strokeWidth={5} />
    </svg>
  );
});
