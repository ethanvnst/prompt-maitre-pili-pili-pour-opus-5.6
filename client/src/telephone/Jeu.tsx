import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { JoueurVue, VueSalon } from '../../../partage/types.ts';
import { agir, commander, quitter, reagir, useSalon, type Reaction } from '../salon.ts';
import { basculerSon, estMuet, jouerSon, vibrer } from '../sons.ts';
import { Carte, Jeton } from '../ui/Carte.tsx';
import { IconeMission, MissionCarte } from '../ui/Mission.tsx';
import { Avatar, PiliIcone } from '../ui/Piment.tsx';
import { Regles } from '../ui/Regles.tsx';
import { Decompte, Feuille, Pilis, pluriel, REACTIONS, Score } from '../ui/divers.tsx';
import { ZoneJoueur } from './Main.tsx';
import { Fin, Scores } from '../ui/Scores.tsx';

export function JeuTel({ vue }: { vue: VueSalon }) {
  const { reactions } = useSalon();
  const m = vue.manche!;
  const moi = vue.joueurs.find((j) => j.id === vue.monId);
  const [feuille, setFeuille] = useState<'missions' | 'menu' | 'regles' | null>(null);

  // Prévenir son propriétaire quand c'est à lui, même s'il regarde ailleurs.
  const aMoi = !!moi?.attendu && ['paris', 'pli', 'echange', 'saboteur'].includes(vue.phase);
  const cle = `${m.numero}-${vue.phase}-${m.pliNumero}`;
  useEffect(() => { if (aMoi) { vibrer([60, 40, 60]); jouerSon('tour'); } }, [aMoi, cle]);
  useEffect(() => { setFeuille((f) => (f === 'missions' ? null : f)); }, [vue.phase]);

  return (
    <div className="ecran mx-auto flex h-dvh max-w-xl flex-col overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="flex items-center gap-2.5 px-3 pt-2 pb-1.5">
        {moi && <Avatar n={moi.avatar} taille={36} />}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-bold">{moi?.nom ?? 'Spectateur'}</p>
          {moi && <Pilis n={moi.pilis} seuil={vue.config.seuil} taille={15} />}
        </div>
        <button type="button" className="bouton bouton-calme !min-h-[42px] !px-4" onClick={() => setFeuille('menu')}>Menu</button>
      </header>

      {!['mission', 'saboteur', 'manche_finie', 'partie_finie'].includes(vue.phase) && (
        <button type="button" onClick={() => setFeuille('missions')} className="mx-3 flex items-center gap-2 rounded-xl bg-craie px-2.5 py-1.5 text-left text-encre">
          <span className="flex flex-none gap-1">{m.missions.map((x) => <span key={x.id} className="flex size-8 items-center justify-center rounded-full bg-vif text-white"><IconeMission nom={x.icone} taille={19} /></span>)}</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-bold">{m.missions.map((x) => x.nom).join(' + ')}</span>
            <span className="block truncate text-[0.9375rem] font-semibold text-[#7b6652]">{m.regleGagnant}</span>
          </span>
          <span className="flex-none text-[0.9375rem] font-bold underline underline-offset-2">Détail</span>
        </button>
      )}

      {vue.phase === 'mission' || vue.phase === 'saboteur' ? <EcranMission vue={vue} moi={moi} />
        : vue.phase === 'manche_finie' ? <EcranScores vue={vue} moi={moi} />
        : vue.phase === 'partie_finie' ? <EcranFin vue={vue} />
        : (
          <>
            <div className="defile flex min-h-0 flex-1 flex-col px-3 py-2 [container-type:size]"><Sieges vue={vue} reactions={reactions} /></div>
            {vue.moi && moi ? <ZoneJoueur vue={vue} moi={vue.moi} joueur={moi} /> : <p className="px-5 py-6 text-center font-bold">Tu regardes cette partie. Tu entres dans la prochaine.</p>}
          </>
        )}

      <Feuille ouvert={feuille === 'missions'} fermer={() => setFeuille(null)} titre={`Manche ${m.numero}`}>
        <div className="space-y-3">{m.missions.map((x) => <MissionCarte key={x.id} mission={x} />)}</div>
        <p className="mt-4">Donneur : <b>{vue.joueurs.find((j) => j.id === m.donneur)?.nom}</b>. Son voisin suivant parie et joue en premier.</p>
        {m.saboteur && <p>Saboteur : <b>{vue.joueurs.find((j) => j.id === m.saboteur)?.nom}</b>.</p>}
      </Feuille>
      <Feuille ouvert={feuille === 'regles'} fermer={() => setFeuille(null)} titre="Les règles"><Regles vue={vue} /></Feuille>
      <Feuille ouvert={feuille === 'menu'} fermer={() => setFeuille(null)} titre="Menu"><Menu vue={vue} regles={() => setFeuille('regles')} fermer={() => setFeuille(null)} /></Feuille>
    </div>
  );
}

export function BarreReactions() {
  return (
    <div className="flex justify-center gap-1.5" role="group" aria-label="Réagir">
      {REACTIONS.map((r, i) => <button key={r} type="button" aria-label={`Envoyer ${r}`} onClick={() => reagir(i)} className="size-12 rounded-full bg-fond2 text-2xl leading-none transition-transform active:scale-90">{r}</button>)}
    </div>
  );
}

export function ReactionVolante({ reactions, joueur }: { reactions: Reaction[]; joueur: string }) {
  const r = reactions.filter((x) => x.joueur === joueur).at(-1);
  return (
    <AnimatePresence>
      {r && <motion.span key={r.cle} className="pointer-events-none absolute -top-2 left-1/2 z-20 text-[2.25rem] leading-none" initial={{ x: '-50%', y: 14, scale: 0.4, opacity: 0 }} animate={{ x: '-50%', y: -8, scale: 1, opacity: 1 }} exit={{ x: '-50%', y: -30, opacity: 0 }}>{REACTIONS[r.i]}</motion.span>}
    </AnimatePresence>
  );
}

/** Tour de table compact : chaque case montre la carte posée, le pari et la progression. */
function Sieges({ vue, reactions }: { vue: VueSalon; reactions: Reaction[] }) {
  const m = vue.manche!;
  const n = vue.joueurs.length;
  const i0 = Math.max(0, vue.joueurs.findIndex((j) => j.id === vue.monId));
  const ordre = [...vue.joueurs.slice(i0), ...vue.joueurs.slice(0, i0)];
  const colonnes = n <= 4 ? n : n <= 6 ? 3 : 4;
  const nom = (id: string | null) => vue.joueurs.find((j) => j.id === id)?.nom;
  const r = m.resultatPli;
  const enParis = vue.phase === 'paris' || (vue.phase === 'echange' && m.pliNumero === 0);
  const notes = vue.phase === 'pli_fini' ? (r?.notes ?? []).reduce((t, x) => t + Math.ceil(x.length / 42) * 19, 0) : 0;
  // Cartes sur le front : une ligne de jetons sous chaque case (3 par ligne, 2 quand les cases sont étroites).
  const jetons = Math.max(0, ...vue.joueurs.map((j) => Math.ceil((j.cartesVisibles?.length ?? 0) / (n > 6 ? 2 : 3)))) * 28;
  // Deux bornes : la taille de l'écran, puis la place laissée libre par la main (cqh), textes de chaque rangée déduits.
  const largeurCarte = n <= 4 ? `max(30px, min(74px, 11.5dvh, (100cqh - ${92 + notes + jetons}px) / 1.4))`
    : `max(30px, min(${n <= 6 ? '58px, 8.4dvh' : '46px, 6.3dvh'}, (100cqh - ${150 + notes + 2 * jetons}px) / 2.8))`;
  return (
    <div className="m-auto w-full">
      <p className="mb-1.5 text-center leading-tight font-bold" aria-live="polite">
        {vue.phase === 'pli_fini' && r ? (r.gagnant ? `${r.gagnant === vue.monId ? 'Tu remportes' : `${nom(r.gagnant)} remporte`} le pli${r.valeurPli > 1 ? ' double' : ''} !` : 'Personne ne remporte ce pli')
          : vue.phase === 'paris' ? (m.totalParis === null ? pluriel(m.totalPlis, 'pli') + ' à gagner' : `${pluriel(m.totalParis, 'pli')} parié${m.totalParis > 1 ? 's' : ''} sur ${m.totalPlis}`)
          : vue.phase === 'echange' ? 'Échange de cartes' : `Pli ${m.pliNumero} sur ${m.nbCartes}`}
      </p>
      {vue.phase === 'pli_fini' && r?.notes.map((x) => <p key={x} className="text-center text-[0.9375rem] leading-tight text-soleil">{x}</p>)}
      <ul className="mt-1.5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${colonnes}, minmax(0, 1fr))` }}>
        {ordre.map((j) => {
          const posee = m.joues.find((x) => x.joueur === j.id);
          const gagne = vue.phase === 'pli_fini' && r?.gagnant === j.id;
          const eteinte = vue.phase === 'pli_fini' && !gagne;
          return (
            <li key={j.id} className={`relative flex flex-col items-center rounded-2xl px-1 transition-colors ${n > 6 ? 'py-1' : 'py-1.5'} ${gagne ? 'bg-soleil text-encre' : 'bg-tapis'} ${j.attendu ? 'appel' : ''}`}>
              <ReactionVolante reactions={reactions} joueur={j.id} />
              <div className="relative flex items-center justify-center" style={{ width: enParis && j.cartesVisibles ? (jetons > 28 ? '28px' : '34px') : largeurCarte, aspectRatio: enParis ? '1' : '100/140' }}>
                <AnimatePresence mode="popLayout">
                  {posee ? (
                    <motion.div key={posee.carte.uid} className="w-full" initial={{ y: -24, scale: 0.6, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: eteinte && posee.carte.uid !== r?.uidGagnante ? 0.55 : 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }}>
                      <Carte carte={posee.carte} speciales={vue.speciales} valeur={posee.valeur} className="w-full" />
                    </motion.div>
                  ) : enParis && j.aParie ? (
                    <motion.span key="pari" className={`font-titre leading-none text-soleil ${j.cartesVisibles ? 'text-[1.75rem]' : 'text-[2.25rem]'}`} initial={{ scale: 0.3 }} animate={{ scale: 1 }}>{j.pari ?? '✓'}</motion.span>
                  ) : <motion.span key="vide" className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-dashed border-white/20" initial={false}><Avatar n={j.avatar} taille="72%" /></motion.span>}
                </AnimatePresence>
              </div>
              <span className="mt-0.5 max-w-full truncate text-[0.9375rem] leading-tight font-bold">{j.id === vue.monId ? 'Toi' : j.nom}</span>
              <span className={`items-center gap-1.5 text-[0.9375rem] leading-tight font-bold ${enParis && (n > 6 || jetons > 28) ? 'hidden' : 'flex'}`}>
                {!enParis && <Score j={j} className="text-[1.0625rem]" />}
                <span className="chiffres inline-flex items-center" aria-label={pluriel(j.pilis, 'Pili')}><PiliIcone taille={15} />{j.pilis}</span>
              </span>
              {!j.connecte && !j.bot && <span className="text-[0.8125rem] leading-tight text-vif">{j.relais ? 'robot en relais' : 'absent'}</span>}
              {j.cartesVisibles && <span className="mt-1 flex flex-wrap justify-center gap-0.5">{j.cartesVisibles.map((c) => <Jeton key={c.uid} carte={c} speciales={vue.speciales} />)}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EcranMission({ vue, moi }: { vue: VueSalon; moi: JoueurVue | undefined }) {
  const m = vue.manche!;
  const saboteur = vue.joueurs.find((j) => j.id === m.saboteur);
  const jeSabote = vue.phase === 'saboteur' && m.saboteur === vue.monId;
  return (
    <>
      <div className="defile flex min-h-0 flex-1 flex-col px-4">
        <div className="m-auto w-full space-y-3 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-titre text-[1.75rem] leading-tight">Manche {m.numero}</h2>
            <p className="font-bold text-soleil">{pluriel(m.nbCartes, 'carte')} chacun</p>
          </div>
          {m.missions.map((x, i) => (
            <motion.div key={x.id} initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.15, type: 'spring', stiffness: 260, damping: 24 }}><MissionCarte mission={x} grand={m.missions.length === 1 && vue.phase === 'mission'} /></motion.div>
          ))}
          {vue.phase === 'saboteur' && !jeSabote && <p className="rounded-2xl bg-tapis p-4 text-center font-bold">{saboteur?.nom} sabote la manche et choisit une deuxième mission…</p>}
          {jeSabote && (
            <div className="pt-2">
              <h3 className="font-titre text-[1.375rem] leading-tight text-soleil">Tu es le Saboteur</h3>
              <p className="mb-3">Choisis la mission qui s'ajoute à la première.</p>
              <div className="space-y-2.5">
                {m.choixSaboteur!.map((x, i) => (
                  <button key={x.id} type="button" className="block w-full text-left transition-transform active:scale-[0.98]" onClick={() => agir({ type: 'saboter', index: i })}><MissionCarte mission={x} /></button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="space-y-3 px-4 py-3">
        <Decompte vue={vue} />
        {vue.phase === 'mission' && moi && (
          <button type="button" className="bouton w-full" disabled={moi.pret} onClick={() => agir({ type: 'pret' })}>{moi.pret ? 'On attend les autres…' : 'Compris, distribue !'}</button>
        )}
      </div>
    </>
  );
}

function EcranScores({ vue, moi }: { vue: VueSalon; moi: JoueurVue | undefined }) {
  const m = vue.manche!;
  const ligne = m.scores!.find((l) => l.joueur === vue.monId);
  const gageMoi = m.gage?.joueur === vue.monId && m.gage.statut === 'en_cours';
  return (
    <>
      <div className="defile min-h-0 flex-1 px-4 pt-2">
        {ligne && (
          <div className="mb-3">
            <h2 className="font-titre text-[1.75rem] leading-tight text-soleil">{ligne.pari === ligne.plis ? 'Parole tenue !' : ligne.plis > ligne.pari ? 'Trop gourmand' : 'Trop optimiste'}</h2>
            <p>Pari : {ligne.pari}. Plis remportés : {ligne.plis}. {ligne.total > 0 ? `Tu prends ${pluriel(ligne.total, 'Pili')}.` : ligne.total < 0 ? `Tu rends ${pluriel(-ligne.total, 'Pili')}.` : 'Aucun Pili pour toi.'}</p>
          </div>
        )}
        {m.gage && (
          <div className="etiquette mb-3 p-3.5">
            <p className="font-bold text-[#b3201a]">Gage pour {gageMoi || m.gage.joueur === vue.monId ? 'toi' : vue.joueurs.find((j) => j.id === m.gage!.joueur)?.nom}</p>
            <p className="text-lg leading-snug font-semibold">{m.gage.texte}</p>
            {gageMoi && (
              <div className="mt-2.5 flex gap-2.5">
                <button type="button" className="bouton !min-h-[46px] flex-1" onClick={() => agir({ type: 'gage', fait: true })}>C'est fait</button>
                <button type="button" className="min-h-[46px] flex-1 rounded-[14px] border-[2.5px] border-encre font-bold" onClick={() => agir({ type: 'gage', fait: false })}>Je passe</button>
              </div>
            )}
            {m.gage.statut !== 'en_cours' && <p className="mt-1 font-bold">{m.gage.statut === 'fait' ? 'Relevé ! Bravo.' : 'Passé, sans rancune.'}</p>}
          </div>
        )}
        <Scores vue={vue} />
      </div>
      <div className="space-y-3 px-4 py-3">
        {moi?.pret ? <BarreReactions /> : null}
        {moi && <button type="button" className="bouton w-full" disabled={moi.pret} onClick={() => agir({ type: 'pret' })}>{moi.pret ? 'On attend les autres…' : m.derniereManche ? 'Voir le résultat final' : 'Manche suivante'}</button>}
        {vue.jeSuisHote && moi?.pret && <button type="button" className="bouton bouton-calme w-full" onClick={() => commander({ type: 'suite' })}>Continuer sans attendre</button>}
      </div>
    </>
  );
}

function EcranFin({ vue }: { vue: VueSalon }) {
  return (
    <>
      <div className="defile min-h-0 flex-1 px-4 pt-2"><Fin vue={vue} /></div>
      <div className="space-y-3 px-4 py-3">
        <BarreReactions />
        {vue.jeSuisHote ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" className="bouton bouton-calme" onClick={() => commander({ type: 'arreter' })}>Retour au salon</button>
            <button type="button" className="bouton bouton-vif" onClick={() => commander({ type: 'lancer' })}>Revanche</button>
          </div>
        ) : <p className="text-center font-bold">L'hôte peut lancer la revanche.</p>}
      </div>
    </>
  );
}

function Menu({ vue, regles, fermer }: { vue: VueSalon; regles: () => void; fermer: () => void }) {
  const [muet, setMuet] = useState(estMuet());
  const [confirme, setConfirme] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  const absents = vue.joueurs.filter((j) => !j.bot && j.id !== vue.monId && (!j.connecte || j.relais));
  const bouton = 'bouton bouton-calme w-full';
  return (
    <div className="space-y-2.5">
      <button type="button" className={bouton} onClick={regles}>Relire les règles</button>
      <button type="button" className={bouton} onClick={() => setMuet(basculerSon())}>{muet ? 'Activer le son' : 'Couper le son'}</button>
      {vue.jeSuisHote && (
        <>
          <h3 className="pt-3 font-titre text-soleil">Hôte</h3>
          {(vue.phase === 'mission' || vue.phase === 'manche_finie') && <button type="button" className={bouton} onClick={() => { void commander({ type: 'suite' }); fermer(); }}>Continuer sans attendre</button>}
          {absents.map((j) => (
            <button key={j.id} type="button" className={bouton} onClick={() => commander({ type: 'relais', id: j.id, actif: !j.relais })}>{j.relais ? `Rendre sa place à ${j.nom}` : `Un robot joue pour ${j.nom}`}</button>
          ))}
          {vue.phase !== 'partie_finie' && (
            <button type="button" className={confirme ? 'bouton bouton-vif w-full' : bouton} onClick={() => {
              if (confirme) { void commander({ type: 'arreter' }); fermer(); return; }
              setConfirme(true);
              clearTimeout(minuteur.current);
              minuteur.current = setTimeout(() => setConfirme(false), 4000);
            }}>{confirme ? 'Oui, arrêter la partie' : 'Arrêter la partie'}</button>
          )}
        </>
      )}
      {(vue.jeSuisSpectateur || vue.phase === 'partie_finie') && <button type="button" className={bouton} onClick={quitter}>Quitter la table</button>}
    </div>
  );
}
