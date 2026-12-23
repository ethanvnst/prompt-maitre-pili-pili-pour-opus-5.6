import { useState } from 'react';
import type { VueSalon } from '../../../partage/types.ts';
import { ChoixMode, PanneauHote } from '../ui/PanneauHote.tsx';
import { Avatar, NOMS_AVATARS } from '../ui/Piment.tsx';
import { Regles } from '../ui/Regles.tsx';
import { Feuille, MODES } from '../ui/divers.tsx';
import { commander, quitter, rejoindre, useSalon } from '../salon.ts';
import { JeuTel } from './Jeu.tsx';

const cadre = 'ecran mx-auto flex h-dvh max-w-xl flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]';

export function Telephone() {
  const { vue } = useSalon();
  if (!vue) return <div className={`${cadre} items-center justify-center gap-4`}><Avatar n={0} taille={96} /><p className="font-bold">Connexion à la table…</p></div>;
  if (!vue.monId) return <Rejoindre vue={vue} />;
  if (vue.phase === 'lobby') return <SalonTel vue={vue} />;
  return <JeuTel vue={vue} />;
}

function Rejoindre({ vue }: { vue: VueSalon }) {
  const pris = new Set(vue.joueurs.map((j) => j.avatar));
  const memoire = (() => { try { return localStorage.getItem('pili-nom') ?? ''; } catch { return ''; } })();
  const [nom, setNom] = useState(memoire);
  const [choix, setChoix] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const avatar = choix !== null && !pris.has(choix) ? choix : [0, 1, 2, 3, 4, 5, 6, 7].find((i) => !pris.has(i)) ?? 0;
  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim() || envoi) return;
    try { localStorage.setItem('pili-nom', nom.trim()); } catch { /* sans importance */ }
    setEnvoi(true);
    await rejoindre(nom.trim(), avatar);
    setEnvoi(false);
  };
  return (
    <form onSubmit={valider} className={`${cadre} defile px-5`}>
      <div className="m-auto w-full py-6">
        <h1 className="font-titre text-[2.75rem] leading-[0.95] text-soleil">Pili Pili</h1>
        <p className="mt-2 text-lg">Annonce tes plis, tiens parole, évite les piments.</p>
        <label className="mt-6 block font-bold" htmlFor="nom">Ton prénom</label>
        <input id="nom" className="champ mt-1.5" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={14} autoComplete="given-name" autoCapitalize="words" enterKeyHint="go" placeholder="Prénom" />
        <fieldset className="mt-6">
          <legend className="font-bold">Ton piment</legend>
          <div className="mt-2 grid grid-cols-4 gap-2.5">
            {NOMS_AVATARS.map((n, i) => {
              const occupe = pris.has(i);
              return (
                <button key={n} type="button" disabled={occupe} aria-pressed={i === avatar} aria-label={occupe ? `${n}, déjà pris` : n} onClick={() => setChoix(i)}
                  className={`flex flex-col items-center rounded-2xl p-1.5 transition-colors ${i === avatar ? 'bg-craie text-encre' : ''} ${occupe ? 'opacity-25' : ''}`}>
                  <Avatar n={i} taille="100%" className="max-w-[72px]" />
                  <span className="mt-0.5 text-[0.9375rem] font-bold">{n}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <button type="submit" className="bouton bouton-vif mt-6 w-full" disabled={!nom.trim() || envoi}>S'asseoir à la table</button>
        {vue.phase !== 'lobby' && vue.phase !== 'partie_finie' && <p className="mt-3 text-center text-doux">Une partie est en cours. Tu la suis en spectateur, puis tu entres dans la suivante.</p>}
      </div>
    </form>
  );
}

function SalonTel({ vue }: { vue: VueSalon }) {
  const [feuille, setFeuille] = useState<'regles' | 'reglages' | null>(null);
  const hote = vue.joueurs.find((j) => j.id === vue.hote);
  const petit = 'size-11 rounded-xl bg-tapis text-xl font-bold leading-none disabled:opacity-25';
  return (
    <div className={cadre}>
      <div className="defile flex-1 px-5 pt-5">
        <h1 className="font-titre text-[1.75rem] leading-tight">Autour de la table</h1>
        <p className="text-doux">{vue.jeSuisHote ? 'Tu es l’hôte. Range les places comme autour de la vraie table : on joue de haut en bas.' : 'On joue dans cet ordre, de haut en bas.'}</p>
        <ul className="mt-4 space-y-2">
          {vue.joueurs.map((j, i) => (
            <li key={j.id} className={`panneau flex items-center gap-3 p-2 pr-2.5 ${j.connecte ? '' : 'opacity-50'}`}>
              <Avatar n={j.avatar} taille={48} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-bold">{j.nom}{j.id === vue.monId && ' (toi)'}</span>
                <span className="block text-[0.9375rem] text-doux">{j.bot ? 'Robot' : j.id === vue.hote ? 'Hôte' : j.connecte ? 'À table' : 'Absent pour l’instant'}</span>
              </span>
              {vue.jeSuisHote && (
                <>
                  <button type="button" className={petit} disabled={i === 0} aria-label={`Monter ${j.nom}`} onClick={() => commander({ type: 'deplacer', id: j.id, pas: -1 })}>↑</button>
                  <button type="button" className={petit} disabled={i === vue.joueurs.length - 1} aria-label={`Descendre ${j.nom}`} onClick={() => commander({ type: 'deplacer', id: j.id, pas: 1 })}>↓</button>
                  {j.id !== vue.monId && <button type="button" className={`${petit} !text-[1.625rem]`} aria-label={`Retirer ${j.nom}`} onClick={() => commander({ type: 'retirer', id: j.id })}>×</button>}
                </>
              )}
            </li>
          ))}
        </ul>
        {vue.jeSuisHote ? (
          <>
            {vue.joueurs.length < 8 && <button type="button" className="bouton bouton-calme mt-2 w-full" onClick={() => commander({ type: 'robot' })}>Ajouter un robot</button>}
            <h2 className="mt-6 mb-2 font-titre text-[1.25rem]">Quel piment ce soir ?</h2>
            <ChoixMode vue={vue} />
          </>
        ) : (
          <div className="etiquette mt-6 p-4">
            <p className="font-titre text-[1.25rem]">{MODES[vue.config.mode].nom}</p>
            <p className="font-semibold">{MODES[vue.config.mode].texte}</p>
          </div>
        )}
        <div className="my-4 grid grid-cols-2 gap-2.5">
          <button type="button" className="bouton bouton-calme" onClick={() => setFeuille('regles')}>Règles</button>
          {vue.jeSuisHote ? <button type="button" className="bouton bouton-calme" onClick={() => setFeuille('reglages')}>Réglages</button>
            : <button type="button" className="bouton bouton-calme" onClick={quitter}>Quitter la table</button>}
        </div>
      </div>
      <div className="px-5 py-4">
        {vue.jeSuisHote
          ? <button type="button" className="bouton bouton-vif w-full" disabled={vue.joueurs.length < 2} onClick={() => commander({ type: 'lancer' })}>{vue.joueurs.length < 2 ? 'Il manque au moins une personne' : 'Lancer la partie'}</button>
          : <p className="text-center font-bold">{hote ? `${hote.nom} lance la partie quand tout le monde est là.` : 'On attend le lancement.'}</p>}
      </div>
      <Feuille ouvert={feuille === 'regles'} fermer={() => setFeuille(null)} titre="Les règles"><Regles vue={vue} /></Feuille>
      <Feuille ouvert={feuille === 'reglages'} fermer={() => setFeuille(null)} titre="Réglages"><PanneauHote vue={vue} /></Feuille>
    </div>
  );
}
