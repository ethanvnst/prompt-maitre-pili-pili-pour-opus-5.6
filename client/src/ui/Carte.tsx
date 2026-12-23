import { memo } from 'react';
import type { CarteVue, SpecialeDef } from '../../../partage/types.ts';
import { CRAIE, ENCRE, humeurDe, maturite, PimentForme } from './Piment.tsx';

const RAYONS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 * Math.PI) / 180, b = a + 0.26;
  const p = (x: number) => `${(50 + 120 * Math.cos(x)).toFixed(1)} ${(84 + 120 * Math.sin(x)).toFixed(1)}`;
  return `M50 84L${p(a)}L${p(b)}Z`;
}).join('');

const contour = { stroke: ENCRE, strokeWidth: 6, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const };

const TEINTES: Record<string, [string, string]> = {
  double: ['#ff5a1f', '#ffc42e'], tiki: ['#0f6f5c', '#c9f23a'], inversion: ['#2459c9', '#ffc42e'], baillon: ['#c21f6b', '#ffd1e3'],
  troc: ['#7a3fd0', '#ffc42e'], deviation: ['#1794b8', '#e6fbff'], annulation: ['#3a3f4a', '#ff7a5c'],
};

function DessinSpecial({ effet, teinte }: { effet: string; teinte: string }) {
  const t = { fill: 'none', stroke: ENCRE, strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (effet) {
    case 'tiki': return (
      <g stroke={ENCRE} strokeWidth={3} strokeLinejoin="round">
        <path d="M28 14Q50 0 72 14L76 62Q70 92 50 94Q30 92 24 62Z" fill="#b8692e" />
        <path d="M28 14Q50 0 72 14L73 26Q50 18 27 26Z" fill={teinte} />
        <path d="M30 34l16 5v9q-13 3-16-6ZM70 34l-16 5v9q13 3 16-6Z" fill="#fff" />
        <circle cx={40} cy={43} r={2.600} fill={ENCRE} /><circle cx={60} cy={43} r={2.600} fill={ENCRE} />
        <path d="M45 50h10l3 10H42Z" fill={teinte} />
        <path d="M30 67h40q-2 17-20 17T30 67Z" fill={ENCRE} /><path d="M36 67v7l5-7M46 67v7l5-7M57 67v7l5-7" fill="#fff" strokeWidth={1.500} />
      </g>);
    case 'inversion': return (
      <g>
        <g transform="translate(-14 4) scale(.8)"><PimentForme graine={7} couleur="#e8392b" humeur="fou" /></g>
        <g transform="translate(114 96) rotate(180) scale(.8)"><PimentForme graine={7} couleur="#4f9a3c" humeur="fou" /></g>
      </g>);
    case 'baillon': return <PimentForme graine={9} couleur="#e8392b" humeur="muet" />;
    case 'troc': return (
      <g>
        <g transform="translate(-18 16) scale(.76)"><PimentForme graine={3} couleur="#f0801c" humeur="malin" /></g>
        <g transform="translate(42 16) scale(.76)"><PimentForme graine={6} couleur="#4f9a3c" humeur="sueur" /></g>
        <path {...t} strokeWidth={5} d="M26 12h44m-9-8l10 8l-10 8" />
      </g>);
    case 'deviation': return (
      <g>
        <g transform="translate(24 20) rotate(18 50 50) scale(.76)"><PimentForme graine={5} couleur="#e8392b" humeur="sueur" /></g>
        <path {...t} d="M4 34h34q11 0 11-9t-9-9q-7 0-7 6M4 50h22M4 66h30q9 0 9 8t-8 8q-6 0-6-5" />
      </g>);
    case 'annulation': return (
      <g stroke={ENCRE} strokeWidth={3} strokeLinejoin="round">
        <path d="M58 26q22-4 30 14" fill="none" strokeWidth={5} strokeLinecap="round" />
        <path d="M32 40q0-12 16-12t16 12v48q0 5-5 5H37q-5 0-5-5Z" fill="#e8392b" />
        <path d="M42 28v-9h12v9M36 14h22l6-5" fill="none" strokeWidth={4} strokeLinecap="round" />
        <rect x={37} y={50} width={22} height={20} rx={3} fill={CRAIE} /><path d="M43 60h10" strokeLinecap="round" />
        <path d="M84 42q8 4 12 14M82 48q2 8 0 16M88 46q4 6 4 16" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
      </g>);
    default: return null;
  }
}

function lignes(nom: string) {
  const mots = nom.split(' ');
  return mots.length > 1 ? [mots[0], mots.slice(1).join(' ')] : [nom];
}

export function decrire(c: CarteVue, speciales: SpecialeDef[]): string {
  if (c.type === 'cachee') return 'carte cachée';
  if (c.type === 'nombre') return `le ${c.valeur}`;
  if (c.type === 'joker') return 'le Joker';
  return speciales.find((s) => s.id === c.speciale)?.nom ?? 'carte spéciale';
}

export const Carte = memo(function Carte({ carte, speciales, valeur, className, style }: {
  carte: CarteVue; speciales: SpecialeDef[]; valeur?: number | null; className?: string; style?: React.CSSProperties;
}) {
  const s = carte.type === 'speciale' ? speciales.find((x) => x.id === carte.speciale) : undefined;
  let contenu: React.ReactNode;
  if (carte.type === 'cachee') {
    contenu = (
      <g>
        <rect x={5} y={5} width={90} height={130} rx={7} fill="var(--color-vif)" />
        <clipPath id="dos"><rect x={5} y={5} width={90} height={130} rx={7} /></clipPath>
        <g clipPath="url(#dos)" fill="none" stroke="#0003" strokeWidth={5}>
          {[14, 28, 42, 56, 70, 84].map((r) => <circle key={r} cx={50} cy={70} r={r} />)}
        </g>
        <circle cx={50} cy={70} r={27} fill={CRAIE} stroke={ENCRE} strokeWidth={3} />
        <g transform="translate(24 43) scale(.52)"><PimentForme graine={6} couleur="var(--color-vif)" humeur="dodo" /></g>
      </g>
    );
  } else if (carte.type === 'nombre') {
    const v = carte.valeur;
    contenu = (
      <g>
        <clipPath id="face"><rect x={5} y={5} width={90} height={130} rx={7} /></clipPath>
        <rect x={5} y={5} width={90} height={130} rx={7} fill={maturite(v)} />
        <g clipPath="url(#face)"><path d={RAYONS} fill="#fff" fillOpacity={0.17} /></g>
        <circle cx={50} cy={86} r={38} fill={CRAIE} stroke={ENCRE} strokeWidth={3} />
        <g transform="translate(11 46) scale(.78)"><PimentForme graine={v} couleur={maturite(v)} humeur={humeurDe(v)} tige={v < 14 ? '#1f5f38' : '#2f7a45'} /></g>
        <text x={9} y={37} fontSize={31} fill={CRAIE} {...contour} letterSpacing={-1.500}>{v}</text>
      </g>
    );
  } else if (carte.type === 'joker') {
    contenu = (
      <g>
        <clipPath id="face"><rect x={5} y={5} width={90} height={130} rx={7} /></clipPath>
        <rect x={5} y={5} width={90} height={130} rx={7} fill="#1a1210" />
        <g clipPath="url(#face)">{RAYONS.split('M').filter(Boolean).map((d, i) => <path key={i} d={`M${d}`} fill={['#e8392b', '#ffc42e', '#2f9e6e', '#2459c9'][i % 4]} />)}</g>
        <circle cx={50} cy={88} r={34} fill={CRAIE} stroke={ENCRE} strokeWidth={3} />
        <g transform="translate(15 53) scale(.7)">
          <PimentForme graine={9} couleur="#8a3fd0" humeur="fou" />
          <path d="M28 26Q10 20 12 2Q26 4 36 14Q42 0 50 -6Q58 0 64 14Q74 4 88 2Q90 20 72 26Q50 18 28 26Z" fill="#e8392b" stroke={ENCRE} strokeWidth={3} strokeLinejoin="round" />
          {[[12, 2], [50, -6], [88, 2]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={5} fill="#ffc42e" stroke={ENCRE} strokeWidth={2.400} />)}
        </g>
        <text x={50} y={33} fontSize={valeur == null ? 21 : 33} textAnchor="middle" fill={CRAIE} {...contour}>{valeur ?? 'Joker'}</text>
      </g>
    );
  } else {
    const [fond, teinte] = TEINTES[s?.effet ?? 'tiki'];
    if (s?.effet === 'double') {
      const [a, b] = [Math.min(...s.valeurs!), Math.max(...s.valeurs!)];
      contenu = (
        <g>
          <path d="M12 5H88Q95 5 95 12V52L5 98V12Q5 5 12 5Z" fill={maturite(a)} /><path d="M95 52V128Q95 135 88 135H12Q5 135 5 128V98Z" fill={maturite(b)} />
          <path d="M5 98L95 52" stroke={ENCRE} strokeWidth={4} />
          <text x={9} y={37} fontSize={31} fill={valeur != null && valeur !== a ? '#ffffff55' : CRAIE} {...contour} letterSpacing={-1.500}>{a}</text>
          <text x={90} y={127} fontSize={31} textAnchor="end" fill={valeur != null && valeur !== b ? '#ffffff55' : CRAIE} {...contour} letterSpacing={-1.500}>{b}</text>
          <g transform="translate(31 53) scale(.36)"><PimentForme graine={5} couleur="#ffc42e" humeur="malin" /></g>
        </g>
      );
    } else {
      const l = lignes(s?.nom ?? '?');
      contenu = (
        <g>
          <clipPath id="face"><rect x={5} y={5} width={90} height={130} rx={7} /></clipPath>
          <rect x={5} y={5} width={90} height={130} rx={7} fill={fond} />
          <g clipPath="url(#face)" fill="none" stroke={teinte} strokeOpacity={0.35} strokeWidth={6}>
            {[44, 58, 72, 86, 100].map((r) => <circle key={r} cx={50} cy={86} r={r} />)}
          </g>
          <circle cx={50} cy={89} r={37} fill={teinte} stroke={ENCRE} strokeWidth={3} />
          <g transform="translate(17 55) scale(.66)"><DessinSpecial effet={s?.effet ?? 'tiki'} teinte={teinte} /></g>
          {l.map((x, i) => <text key={x} x={11} y={(l.length > 1 ? 21 : 27) + i * 16} fontSize={x.length > 8 ? 12.5 : 14.500} fill={CRAIE} {...contour} strokeWidth={4.500}>{x}</text>)}
        </g>
      );
    }
  }
  return (
    <svg viewBox="0 0 100 140" className={className} style={{ display: 'block', ...style }} role="img" aria-label={decrire(carte, speciales)}>
      <rect x={1.500} y={1.500} width={97} height={137} rx={11} fill={CRAIE} stroke={ENCRE} strokeWidth={3} />
      {contenu}
    </svg>
  );
});

const COURTS: Record<string, string> = {
  double: '25/52', tiki: 'Tiki', inversion: 'Volte', baillon: 'Bâillon', troc: 'Troc', deviation: 'Courant', annulation: 'Extinct.',
};

/** Version réduite à un numéro, pour montrer la main d'un voisin en peu de place. */
export function Jeton({ carte, speciales }: { carte: CarteVue; speciales: SpecialeDef[] }) {
  const v = carte.type === 'nombre' ? carte.valeur : null;
  const fond = v !== null ? maturite(v) : carte.type === 'cachee' ? 'var(--color-tapis)' : '#7a3fd0';
  const effet = carte.type === 'speciale' ? speciales.find((s) => s.id === carte.speciale)?.effet : undefined;
  const court = v ?? (effet ? COURTS[effet] : carte.type === 'joker' ? 'Joker' : '?');
  return (
    <span aria-label={decrire(carte, speciales)} title={decrire(carte, speciales)}
      className="chiffres inline-flex h-[26px] min-w-[26px] items-center justify-center rounded-[6px] border-2 border-encre px-[3px] text-[15px] leading-none font-bold text-white"
      style={{ background: fond, textShadow: '0 1px 2px #000a' }}>{court}</span>
  );
}
