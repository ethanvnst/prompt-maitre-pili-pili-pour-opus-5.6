import { useState } from 'react';
import type { Boite, Config, VueSalon } from '../../../partage/types.ts';
import { commander } from '../salon.ts';
import { Interrupteur, MODES } from './divers.tsx';
import { LIBELLE_SOURCE } from './Mission.tsx';

const regler = (config: Partial<Config>) => commander({ type: 'config', config });

export function ChoixMode({ vue, grand = false }: { vue: VueSalon; grand?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Mode de jeu" className={`grid gap-2.5 ${grand ? 'grid-cols-3' : 'grid-cols-1'}`}>
      {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => {
        const actif = vue.config.mode === m;
        return (
          <button key={m} type="button" role="radio" aria-checked={actif} disabled={!vue.jeSuisHote} onClick={() => regler({ mode: m })}
            className={`rounded-[14px] border-[2.5px] p-3 text-left transition-colors ${actif ? 'border-encre bg-craie text-encre' : 'border-transparent bg-fond2 text-craie'}`}>
            <span className={`block font-titre leading-tight ${grand ? 'text-[1.375rem]' : 'text-[1.125rem]'}`}>{MODES[m].nom}</span>
            <span className="mt-1 block text-[0.9375rem] leading-snug font-semibold opacity-85">{MODES[m].texte}</span>
          </button>
        );
      })}
    </div>
  );
}

function Compteur({ titre, aide, valeur, min, max, pas = 1, onChange, format = String }: {
  titre: string; aide?: string; valeur: number; min: number; max: number; pas?: number; onChange: (v: number) => void; format?: (v: number) => string;
}) {
  const bouton = 'size-11 flex-none rounded-xl border-[2.5px] border-encre bg-craie text-encre text-2xl leading-none font-bold disabled:opacity-35';
  return (
    <div className="flex items-center gap-4 py-3">
      <span className="flex-1"><span className="block font-bold">{titre}</span>{aide && <span className="block text-[0.9375rem] text-doux">{aide}</span>}</span>
      <button type="button" className={bouton} aria-label={`Diminuer : ${titre}`} disabled={valeur <= min} onClick={() => onChange(Math.max(min, valeur - pas))}>−</button>
      <span className="chiffres min-w-14 text-center text-xl font-bold">{format(valeur)}</span>
      <button type="button" className={bouton} aria-label={`Augmenter : ${titre}`} disabled={valeur >= max} onClick={() => onChange(Math.min(max, valeur + pas))}>+</button>
    </div>
  );
}

function Choix<T extends string>({ titre, aide, valeur, options, onChange }: { titre: string; aide?: string; valeur: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="py-3">
      <span className="block font-bold">{titre}</span>{aide && <span className="block text-[0.9375rem] text-doux">{aide}</span>}
      <div role="radiogroup" aria-label={titre} className="mt-2 flex flex-wrap gap-2">
        {options.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={v === valeur} onClick={() => onChange(v)}
            className={`min-h-11 rounded-xl border-[2.5px] px-3.5 font-bold ${v === valeur ? 'border-encre bg-soleil text-encre' : 'border-transparent bg-fond2'}`}>{l}</button>
        ))}
      </div>
    </div>
  );
}

const NOM_BOITE: Record<Boite, string> = { classique: 'Classique', extra: 'Extra Spicy', maison: 'Inédites' };

export function PanneauHote({ vue }: { vue: VueSalon }) {
  const c = vue.config;
  const [numeros, setNumeros] = useState(c.valeursRetirees.join(', '));
  const enCours = vue.phase !== 'lobby' && vue.phase !== 'partie_finie';
  if (enCours) return <p>Les réglages se changent entre deux parties.</p>;
  const boites: Boite[] = [...(c.mode !== 'extra' ? ['classique' as const] : []), ...(c.mode !== 'classique' ? ['extra' as const] : []), ...(c.missionsMaison ? ['maison' as const] : [])];
  const basculer = (id: string) => regler({ missionsExclues: c.missionsExclues.includes(id) ? c.missionsExclues.filter((x) => x !== id) : [...c.missionsExclues, id] });
  return (
    <div className="divide-y divide-white/10">
      <Compteur titre="Fin de partie" aide="Nombre de Pilis qui arrête la partie. Boîte Classique : 7. Extra Spicy : 8." valeur={c.seuil} min={1} max={30} onChange={(seuil) => regler({ seuil })} />
      <Compteur titre="Nombre de manches" aide="Pour une partie courte." valeur={c.manchesMax} min={0} max={50} onChange={(manchesMax) => regler({ manchesMax })} format={(v) => (v ? String(v) : 'Libre')} />
      <Interrupteur titre="Total des paris interdit" aide="La dernière personne à parier ne peut pas tomber pile sur le nombre de plis." actif={c.sommeInterdite} onChange={(sommeInterdite) => regler({ sommeInterdite })} />
      <Choix titre="Deuxième mission" aide="Le Saboteur est la personne qui a le plus de Pilis." valeur={c.cumul} onChange={(cumul) => regler({ cumul })}
        options={[['jamais', 'Aucune'], ['saboteur', 'Choisie par le Saboteur'], ['auto', 'Au hasard']]} />
      <Interrupteur titre="16 missions inédites" aide="Le parrain, Contagion, Bluff total…" actif={c.missionsMaison} onChange={(missionsMaison) => regler({ missionsMaison })} />
      <Interrupteur titre="Soirée pimentée" aide="Un gage bon enfant pour le pire score de chaque manche. On peut toujours passer." actif={c.soireePimentee} onChange={(soireePimentee) => regler({ soireePimentee })} />
      <Choix titre="Cartes à égalité" aide="Quand un Joker vaut autant qu'une autre carte." valeur={c.egalite} onChange={(egalite) => regler({ egalite })}
        options={[['premier', 'La première jouée gagne'], ['dernier', 'La dernière jouée gagne']]} />
      <Compteur titre="Lecture de la mission" aide="Secondes avant de distribuer." valeur={c.delaiMission} min={0} max={60} pas={5} onChange={(delaiMission) => regler({ delaiMission })} format={(v) => (v ? `${v} s` : 'Attendre')} />
      <Compteur titre="Pause entre deux plis" valeur={c.pausePli} min={1000} max={8000} pas={500} onChange={(pausePli) => regler({ pausePli })} format={(v) => `${(v / 1000).toLocaleString('fr-FR')} s`} />
      {c.mode === 'extra' && (
        <label className="block py-3">
          <span className="block font-bold">Numéros absents du paquet</span>
          <span className="mb-2 block text-[0.9375rem] text-doux">La boîte contient 51 numéros sur 55, sans dire lesquels manquent.</span>
          <input className="champ" inputMode="text" value={numeros} onChange={(e) => setNumeros(e.target.value)}
            onBlur={() => regler({ valeursRetirees: (numeros.match(/\d+/g) ?? []).map(Number) })} />
        </label>
      )}
      <div className="py-3">
        <span className="block font-bold">Missions en jeu</span>
        <span className="block text-[0.9375rem] text-doux">Touche une mission pour la retirer ou la remettre.</span>
        {boites.map((b) => (
          <div key={b} className="mt-4">
            <h3 className="mb-1.5 font-titre text-soleil">{NOM_BOITE[b]}</h3>
            <ul className="space-y-1.5">
              {vue.missionsCatalogue.filter((m) => m.boite === b).map((m) => {
                const active = !c.missionsExclues.includes(m.id);
                return (
                  <li key={m.id}>
                    <button type="button" role="switch" aria-checked={active} onClick={() => basculer(m.id)} className={`w-full rounded-xl bg-fond2 px-3.5 py-2.5 text-left ${active ? '' : 'opacity-45'}`}>
                      <span className={`font-bold ${active ? '' : 'line-through'}`}>{m.nom}</span>
                      <span className="text-[0.9375rem] text-doux"> × {m.exemplaires}, {LIBELLE_SOURCE[m.source].toLowerCase()}</span>
                      <span className="block text-[0.9375rem] leading-snug">{m.texte}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
