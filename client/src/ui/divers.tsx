import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { JoueurVue, VueSalon } from '../../../partage/types.ts';
import { PiliIcone } from './Piment.tsx';

export const MODES = {
  classique: { nom: 'Classique', texte: 'Une mission par manche. Net et tactique.' },
  extra: { nom: 'Extra Spicy', texte: 'Missions cumulées, sabotage et coups bas.' },
  fusion: { nom: 'Fusion', texte: 'Tout le contenu des deux boîtes, plus 16 missions inédites.' },
} as const;

export const REACTIONS = ['🔥', '😂', '😱', '😈', '🙏', '👏'];
export const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export function Feuille({ ouvert, fermer, titre, children, large = false }: {
  ouvert: boolean; fermer: () => void; titre: string; children: React.ReactNode; large?: boolean;
}) {
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const avant = document.activeElement as HTMLElement | null;
    boite.current?.focus();
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer(); };
    window.addEventListener('keydown', touche);
    return () => { window.removeEventListener('keydown', touche); avant?.focus?.(); };
  }, [ouvert]);
  return (
    <AnimatePresence>
      {ouvert && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={fermer}>
          <motion.div ref={boite} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titre}
            className={`flex max-h-[92dvh] w-full flex-col rounded-t-[22px] bg-fond outline-none sm:rounded-[22px] ${large ? 'sm:max-w-3xl' : 'sm:max-w-xl'}`}
            initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={{ type: 'spring', stiffness: 420, damping: 38 }}
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-4 py-3 pr-3 pl-5">
              <h2 className="font-titre text-[1.375rem] leading-tight">{titre}</h2>
              <button type="button" className="bouton bouton-calme !min-h-[44px]" onClick={fermer}>Fermer</button>
            </div>
            <div className="defile flex-1 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Barre qui se vide jusqu'à la suite automatique. */
export function Decompte({ vue }: { vue: VueSalon }) {
  const total = vue.phase === 'mission' ? vue.config.delaiMission * 1000 : 0;
  if (!total || vue.resteMs === null) return null;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-tapis">
      <div key={`${vue.manche?.numero}-${vue.phase}`} className="h-full origin-left rounded-full bg-soleil"
        style={{ ['--depart' as string]: vue.resteMs / total, animation: `ecoule ${vue.resteMs}ms linear forwards` }} />
    </div>
  );
}

export function Pilis({ n, seuil, taille = 16 }: { n: number; seuil: number; taille?: number }) {
  if (seuil > 12) return <span className="chiffres inline-flex items-center gap-1 font-bold"><PiliIcone taille={taille + 2} />{n}/{seuil}</span>;
  return (
    <span className="inline-flex flex-wrap items-center" role="img" aria-label={`${pluriel(n, 'Pili')} sur ${seuil}`}>
      {Array.from({ length: Math.max(seuil, n) }, (_, i) => <PiliIcone key={i} taille={taille} plein={i < n} />)}
    </span>
  );
}

/** Plis gagnés sur plis pariés, avec un état lisible sans la couleur. */
export function Score({ j, className = '' }: { j: JoueurVue; className?: string }) {
  if (!j.aParie && j.pari === null) return <span className={`text-doux ${className}`}>…</span>;
  return (
    <span className={`chiffres ${className}`} aria-label={`${pluriel(j.plis, 'pli')}, pari ${j.pari ?? 'secret'}`}>
      {j.plis}<span className="opacity-60">/{j.pari ?? '?'}</span>
    </span>
  );
}

export function Interrupteur({ actif, onChange, titre, aide }: { actif: boolean; onChange: (v: boolean) => void; titre: string; aide?: string }) {
  return (
    <button type="button" role="switch" aria-checked={actif} onClick={() => onChange(!actif)} className="flex w-full items-center gap-4 py-3 text-left">
      <span className="flex-1"><span className="block font-bold">{titre}</span>{aide && <span className="block text-[0.9375rem] text-doux">{aide}</span>}</span>
      <span className={`relative h-8 w-14 flex-none rounded-full border-[2.5px] border-encre transition-colors ${actif ? 'bg-soleil' : 'bg-tapis'}`}>
        <span className={`absolute top-[3px] size-[21px] rounded-full border-2 border-encre bg-craie transition-[left] ${actif ? 'left-[27px]' : 'left-[3px]'}`} />
      </span>
    </button>
  );
}
