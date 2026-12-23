import type { Mission, Source } from '../../../partage/types.ts';

const T = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const ICONES: Record<string, React.ReactNode> = {
  calme: <><circle cx={12} cy={12} r={9} /><path d="M8 14q4 4 8 0M9 9v.1M15 9v.1" /></>,
  oeil: <><path d="M2.500 12C7 5 17 5 21.500 12C17 19 7 19 2.500 12Z" /><circle cx={12} cy={12} r={3} fill="currentColor" /></>,
  bandeau: <><path d="M3 9q9-3 18 0v5q-9 3-18 0Z" fill="currentColor" /><path d="M20 10l2.500-3M20 12l2.500 5" /></>,
  echange: <path d="M4 8h14l-4-4M20 16H6l4 4" />,
  tourne: <path d="M20 12a8 8 0 1 1-3-6.200M20 3v5h-5" />,
  interdit: <><circle cx={12} cy={12} r={9} /><path d="M6 6l12 12" /></>,
  hautbas: <path d="M7 20V5M3 9l4-4l4 4M17 4v15M13 15l4 4l4-4" />,
  envers: <path d="M12 3v14M6 12l6 6l6-6M6 21.500h12" />,
  eclair: <path d="M13 2L5 14h6l-1 8l9-13h-6Z" fill="currentColor" />,
  piege: <path d="M2 20h20L12 3ZM12 10v4M12 17v.1" />,
  crane: <><path d="M5 11a7 7 0 1 1 14 0q0 3-3 5v4H8v-4q-3-2-3-5Z" /><circle cx={9.500} cy={11} r={1.600} fill="currentColor" /><circle cx={14.500} cy={11} r={1.600} fill="currentColor" /><path d="M12 17v3" /></>,
  deux: <path d="M7 8q0-4 5-4t5 4q0 3-10 12h10" />,
  mystere: <path d="M8 8q0-4 4-4t4 4q0 2.500-4 5v2M12 19v.1" />,
  secret: <><rect x={4} y={10} width={16} height={11} rx={2} /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  cible: <><circle cx={12} cy={12} r={9} /><circle cx={12} cy={12} r={5} /><circle cx={12} cy={12} r={1.300} fill="currentColor" /></>,
  couronne: <path d="M3 19h18l1-12l-6 5l-4-8l-4 8l-6-5Z" fill="currentColor" />,
};

export function IconeMission({ nom, taille = 28 }: { nom: string; taille?: number }) {
  return <svg viewBox="0 0 24 24" width={taille} height={taille} {...T} aria-hidden="true">{ICONES[nom] ?? ICONES.mystere}</svg>;
}

export const LIBELLE_SOURCE: Record<Source, string> = {
  officiel_verifie: 'Règle officielle', reconstitue: 'Reconstituée', original_inedit: 'Inédite',
};

export function MissionCarte({ mission, grand = false, className = '' }: { mission: Mission; grand?: boolean; className?: string }) {
  return (
    <div className={`etiquette flex items-start ${grand ? 'gap-5 p-5' : 'gap-3 p-3'} ${className}`}>
      <span className={`flex flex-none items-center justify-center rounded-full bg-vif text-white ${grand ? 'size-16' : 'size-11'}`} style={{ border: '2.5px solid var(--color-encre)' }}>
        <IconeMission nom={mission.icone} taille={grand ? 36 : 24} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className={`font-titre leading-[1.1] ${grand ? 'text-[1.75rem]' : 'text-[1.125rem]'}`}>{mission.nom}</h3>
        <p className={`mt-1 font-semibold leading-snug ${grand ? 'text-[1.375rem]' : 'text-[1rem]'}`}>{mission.texte}</p>
        <p className={`mt-1 text-[#7b6652] ${grand ? 'text-base' : 'text-[0.8125rem]'}`}>{LIBELLE_SOURCE[mission.source]}</p>
      </div>
    </div>
  );
}
