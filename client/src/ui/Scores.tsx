import { motion } from 'motion/react';
import type { VueSalon } from '../../../partage/types.ts';
import { Avatar, PimentForme, PiliIcone } from './Piment.tsx';
import { Pilis, pluriel } from './divers.tsx';

/** Résultat de la manche, du meilleur total au pire. */
export function Scores({ vue, grand = false }: { vue: VueSalon; grand?: boolean }) {
  const lignes = [...vue.manche!.scores!].sort((a, b) => a.apres - b.apres);
  const serre = grand && lignes.length > 6;
  return (
    <ul className={serre ? 'space-y-1' : grand ? 'space-y-2' : 'space-y-1.5'}>
      {lignes.map((l, i) => {
        const j = vue.joueurs.find((x) => x.id === l.joueur)!;
        return (
          <motion.li key={l.joueur} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.08 * i }}
            className={`flex items-center gap-3 rounded-2xl pr-3.5 pl-2 ${serre ? 'py-1' : 'py-2'} ${l.joueur === vue.monId ? 'bg-craie text-encre' : 'bg-fond2'}`}>
            <Avatar n={j.avatar} taille={serre ? '2.5rem' : grand ? '3rem' : 42} />
            <div className="min-w-0 flex-1">
              <p className={`truncate font-bold ${grand ? 'text-[1.375rem] leading-tight' : 'text-[1.0625rem]'}`}>{j.nom}</p>
              <p className={`chiffres leading-tight ${grand ? 'text-[1.0625rem]' : 'text-[0.9375rem]'}`}>
                <span className="font-bold">Pari {l.pari}, pris {l.plis}.</span>{' '}
                <span className="opacity-85">{l.details.map((d) => `${d.raison} : ${d.pilis > 0 ? '+' : '−'}${Math.abs(d.pilis)}`).join(', ')}</span>
              </p>
            </div>
            {grand && <span className="flex-none"><Pilis n={l.apres} seuil={vue.config.seuil} taille={20} /></span>}
            <span className={`chiffres flex-none font-titre ${grand ? 'text-[1.625rem]' : 'text-[1.25rem]'} ${l.total > 0 ? (l.joueur === vue.monId ? 'text-[#b3201a]' : 'text-soleil') : 'opacity-50'}`}>{l.total > 0 ? `+${l.total}` : l.total < 0 ? `−${-l.total}` : '0'}</span>
            <span className={`chiffres inline-flex w-[3.25rem] flex-none items-center justify-end gap-1 font-titre ${grand ? 'text-[1.625rem]' : 'text-[1.25rem]'}`}><PiliIcone taille={18} />{l.apres}</span>
          </motion.li>
        );
      })}
    </ul>
  );
}

export function Fin({ vue, grand = false }: { vue: VueSalon; grand?: boolean }) {
  const classement = [...vue.joueurs].sort((a, b) => a.pilis - b.pilis);
  const noms = vue.gagnants.map((id) => vue.joueurs.find((j) => j.id === id)?.nom).join(' et ');
  const moiGagne = vue.monId !== null && vue.gagnants.includes(vue.monId);
  return (
    <div className="py-2 text-center">
      <motion.div initial={{ scale: 0.4, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }} className="mx-auto flex justify-center">
        {vue.gagnants.slice(0, 3).map((id) => <Avatar key={id} n={vue.joueurs.find((j) => j.id === id)!.avatar} taille={grand ? '11rem' : 120} />)}
      </motion.div>
      <h2 className={`mt-3 font-titre leading-tight text-soleil ${grand ? 'text-[3.25rem]' : 'text-[2rem]'}`}>{moiGagne ? (vue.gagnants.length > 1 ? 'Victoire partagée !' : 'Tu gagnes !') : `${noms} ${vue.gagnants.length > 1 ? 'gagnent' : 'gagne'} !`}</h2>
      <p className={grand ? 'text-[1.375rem]' : ''}>{pluriel(classement[0].pilis, 'Pili')} en {pluriel(vue.manche!.numero, 'manche')}. Le palais est intact.</p>
      <ol className={`mx-auto mt-5 text-left ${grand ? 'grid max-w-[60rem] grid-cols-2 gap-2.5' : 'space-y-1.5'}`}>
        {classement.map((j, i) => (
          <li key={j.id} className={`flex items-center gap-3 rounded-2xl p-2 pr-4 ${vue.gagnants.includes(j.id) ? 'bg-craie text-encre' : 'bg-fond2'}`}>
            <span className="chiffres w-7 text-center font-titre text-[1.25rem]">{classement.findIndex((x) => x.pilis === j.pilis) + 1}</span>
            <Avatar n={j.avatar} taille={grand ? '3rem' : 40} />
            <span className={`min-w-0 flex-1 truncate font-bold ${grand ? 'text-[1.375rem]' : 'text-[1.0625rem]'}`}>{j.nom}{i === classement.length - 1 && j.pilis > classement[0].pilis && ', bouche en feu'}</span>
            <span className="chiffres inline-flex items-center gap-1 font-titre text-[1.25rem]"><PiliIcone />{j.pilis}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true"><PimentForme graine={3} couleur="var(--color-vif)" humeur="feu" /></svg>
);
