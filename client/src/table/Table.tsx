import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import type { VueSalon } from '../../../partage/types.ts';
import { commander, useSalon } from '../salon.ts';
import { basculerSon, estMuet } from '../sons.ts';
import { ReactionVolante } from '../telephone/Jeu.tsx';
import { Carte, Jeton } from '../ui/Carte.tsx';
import { Fond } from '../ui/Fond.tsx';
import { MissionCarte } from '../ui/Mission.tsx';
import { ChoixMode, PanneauHote } from '../ui/PanneauHote.tsx';
import { Avatar, PiliIcone } from '../ui/Piment.tsx';
import { Regles } from '../ui/Regles.tsx';
import { Fin, Logo, Scores } from '../ui/Scores.tsx';
import { Decompte, Feuille, MODES, pluriel, Score } from '../ui/divers.tsx';

export function Table() {
  const { vue } = useSalon();
  const [feuille, setFeuille] = useState<'regles' | 'reglages' | null>(null);
  const [muet, setMuet] = useState(estMuet());
  if (!vue) return <div className="ecran flex h-dvh items-center justify-center text-2xl font-bold">Ouverture de la table…</div>;
  const outil = 'bouton bouton-calme !min-h-[2.75rem] !bg-fond/85 !px-4';
  const outils = (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={outil} onClick={() => setFeuille('regles')}>Règles</button>
      {vue.jeSuisHote && (vue.phase === 'lobby' || vue.phase === 'partie_finie') && <button type="button" className={outil} onClick={() => setFeuille('reglages')}>Réglages</button>}
      <button type="button" className={outil} onClick={() => setMuet(basculerSon())}>{muet ? 'Activer le son' : 'Couper le son'}</button>
      <button type="button" className={outil} onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }}>Plein écran</button>
    </div>
  );
  return (
    <div className="ecran relative h-dvh min-h-[560px] overflow-hidden">
      <Fond mode={vue.config.mode} />
      <div className="relative h-full">
        {vue.phase === 'lobby' ? <SalonTable vue={vue} outils={outils} /> : <JeuTable vue={vue} outils={outils} />}
      </div>
      <Feuille large ouvert={feuille === 'regles'} fermer={() => setFeuille(null)} titre="Les règles"><Regles vue={vue} /></Feuille>
      <Feuille large ouvert={feuille === 'reglages'} fermer={() => setFeuille(null)} titre="Réglages"><PanneauHote vue={vue} /></Feuille>
    </div>
  );
}

function Invitation({ vue }: { vue: VueSalon }) {
  const [i, setI] = useState(0);
  const a = vue.adresses[i] ?? vue.adresses[0];
  if (!a) {
    return (
      <div className="etiquette p-6 text-center">
        <p className="font-titre text-[1.5rem] leading-tight">Pas de réseau</p>
        <p className="mt-2 text-[1.125rem] font-semibold">Connecte ce PC au Wi-Fi : le QR code apparaîtra ici tout seul.</p>
      </div>
    );
  }
  return (
    <div className="etiquette flex min-h-0 flex-col items-center p-5 text-center">
      <p className="text-[1.25rem] leading-snug font-bold">Même Wi-Fi que ce PC, puis scanne :</p>
      <div className="my-4 aspect-square w-[min(100%,36vh)] [&>svg]:h-full [&>svg]:w-full" role="img" aria-label={`QR code vers ${a.url}`} dangerouslySetInnerHTML={{ __html: a.qr }} />
      <p className="text-[1.0625rem] font-semibold">ou tape dans le navigateur</p>
      <p className="chiffres text-[1.625rem] leading-tight font-bold break-all select-text">{a.url.replace('http://', '')}</p>
      {vue.adresses.length > 1 && (
        <button type="button" className="mt-2 min-h-10 font-bold underline underline-offset-4" onClick={() => setI((i + 1) % vue.adresses.length)}>Ça ne marche pas ? Essayer l'autre réseau ({vue.adresses[(i + 1) % vue.adresses.length].nom})</button>
      )}
    </div>
  );
}

function SalonTable({ vue, outils }: { vue: VueSalon; outils: React.ReactNode }) {
  const n = vue.joueurs.length;
  return (
    <div className="grid h-full grid-cols-[minmax(0,30%)_minmax(0,1fr)] gap-8 p-7">
      <div className="flex min-h-0 flex-col gap-5">
        <div className="flex items-center gap-2"><Logo className="w-24 flex-none" /><h1 className="font-titre text-[3.75rem] leading-[0.88] text-soleil" style={{ textShadow: '0 .2rem 0 var(--color-encre)' }}>Pili<br />Pili</h1></div>
        <Invitation vue={vue} />
        <div className="mt-auto">{outils}</div>
      </div>
      <div className="flex min-h-0 flex-col gap-5 rounded-[1.5rem] border-[.18rem] border-encre bg-fond p-6">
        <ChoixMode vue={vue} grand />
        <div className="flex items-baseline justify-between">
          <h2 className="font-titre text-[1.5rem]">{n === 0 ? 'La table attend du monde' : `${pluriel(n, 'personne')} à table`}</h2>
          {vue.jeSuisHote && n < 8 && <button type="button" className="bouton bouton-calme !min-h-[2.75rem]" onClick={() => commander({ type: 'robot' })}>Ajouter un robot</button>}
        </div>
        <ul className="grid min-h-0 flex-1 grid-cols-4 grid-rows-2 gap-3">
          {Array.from({ length: 8 }, (_, i) => vue.joueurs[i]).map((j, i) => (
            <li key={j?.id ?? `vide${i}`} className={`relative flex min-h-0 flex-col items-center justify-center rounded-[1.25rem] p-2 ${j ? 'bg-fond2' : 'border-2 border-dashed border-white/15'}`}>
              {j ? (
                <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: j.connecte ? 1 : 0.45 }} transition={{ type: 'spring', stiffness: 340, damping: 18 }} className="flex w-full min-h-0 flex-col items-center">
                  <Avatar n={j.avatar} taille="min(6.5rem, 15vh)" />
                  <span className="mt-1.5 max-w-full truncate text-[1.375rem] leading-tight font-bold">{j.nom}</span>
                  <span className="text-doux">{j.bot ? 'Robot' : j.id === vue.hote ? 'Hôte' : j.connecte ? 'À table' : 'Absent'}</span>
                  {vue.jeSuisHote && <button type="button" aria-label={`Retirer ${j.nom}`} className="absolute top-1.5 right-1.5 size-10 rounded-full text-[1.75rem] leading-none text-doux hover:bg-tapis" onClick={() => commander({ type: 'retirer', id: j.id })}>×</button>}
                </motion.div>
              ) : <span className="text-doux/70">Place libre</span>}
            </li>
          ))}
        </ul>
        {vue.jeSuisHote
          ? <button type="button" className="bouton bouton-vif w-full !text-[1.5rem]" disabled={n < 2} onClick={() => commander({ type: 'lancer' })}>{n < 2 ? 'Il faut au moins 2 personnes' : `Lancer la partie en ${MODES[vue.config.mode].nom}`}</button>
          : <p className="text-center text-[1.25rem] font-bold">L'hôte lance la partie depuis son téléphone.</p>}
      </div>
    </div>
  );
}

const place = (i: number, n: number, rx: number, ry: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return { left: `${50 + rx * Math.cos(a)}%`, top: `${50 + ry * Math.sin(a)}%` };
};

function JeuTable({ vue, outils }: { vue: VueSalon; outils: React.ReactNode }) {
  const { reactions } = useSalon();
  const m = vue.manche!;
  const n = vue.joueurs.length;
  const r = m.resultatPli;
  const nom = (id: string | null) => vue.joueurs.find((j) => j.id === id)?.nom;
  const siege = (id: string) => vue.joueurs.findIndex((j) => j.id === id);
  // Mémorise le gagnant pour faire glisser les cartes vers lui au moment où elles quittent la table.
  const dernierGagnant = useRef<string | null>(null);
  if (vue.phase === 'pli_fini') dernierGagnant.current = r?.gagnant ?? null;
  const vers = dernierGagnant.current ? place(siege(dernierGagnant.current), n, 36.5, 39) : { left: '50%', top: '50%' };
  const [confirme, setConfirme] = useState(false);
  const panneau = vue.phase === 'manche_finie' || vue.phase === 'partie_finie';
  const absents = vue.joueurs.filter((j) => !j.bot && !j.connecte && !j.relais);

  return (
    <div className="grid h-full grid-cols-[minmax(0,26%)_minmax(0,1fr)] gap-4 p-5">
      <aside className="flex min-h-0 flex-col gap-4 rounded-[1.5rem] border-[.18rem] border-encre bg-fond p-5">
        <div>
          <p className="font-bold text-doux">{MODES[vue.config.mode].nom}</p>
          <h1 className="font-titre text-[2.25rem] leading-none">Manche {m.numero}</h1>
        </div>
        <div className="defile min-h-0 flex-1 space-y-3">
          {m.missions.map((x) => <motion.div key={x.id} initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}><MissionCarte mission={x} className="!gap-4 !p-4" /></motion.div>)}
          {!panneau && <p className="px-1 text-[1.125rem] leading-snug font-bold text-soleil">{m.regleGagnant}</p>}
          {m.totalParis !== null && <p className="px-1 text-[1.125rem] font-bold">{pluriel(m.totalParis, 'pli')} parié{m.totalParis > 1 ? 's' : ''} pour {m.totalPlis} à prendre</p>}
          <p className="px-1 text-doux">Donneur : {nom(m.donneur)}{m.saboteur && <><br />Saboteur : {nom(m.saboteur)}</>}</p>
        </div>
        {vue.jeSuisHote && absents.map((j) => <button key={j.id} type="button" className="bouton !min-h-[2.75rem]" onClick={() => commander({ type: 'relais', id: j.id, actif: true })}>Un robot joue pour {j.nom}</button>)}
        {vue.spectateurs.length > 0 && <p className="text-doux">Pour la prochaine partie : {vue.spectateurs.map((s) => s.nom).join(', ')}</p>}
        {outils}
        {vue.jeSuisHote && vue.phase !== 'partie_finie' && (
          <button type="button" className={confirme ? 'bouton bouton-vif' : 'text-left font-bold text-doux underline underline-offset-4'} onBlur={() => setConfirme(false)}
            onClick={() => { if (confirme) { void commander({ type: 'arreter' }); setConfirme(false); } else setConfirme(true); }}>{confirme ? 'Oui, arrêter la partie' : 'Arrêter la partie'}</button>
        )}
      </aside>

      <main className="relative min-h-0">
        {panneau ? (
          <div className="flex h-full flex-col rounded-[1.5rem] border-[.18rem] border-encre bg-fond p-6">
            <div className="defile min-h-0 flex-1">
              {vue.phase === 'partie_finie' ? <Fin vue={vue} grand /> : (
                <div className={m.gage ? 'grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-7 pr-5' : 'mx-auto max-w-[60rem]'}>
                  <div><h2 className="mb-3 font-titre text-[1.875rem] leading-tight">Fin de la manche {m.numero}</h2><Scores vue={vue} grand /></div>
                  {m.gage && (
                    <motion.div initial={{ rotate: 6, scale: 0.7, opacity: 0 }} animate={{ rotate: -1.5, scale: 1, opacity: 1 }} transition={{ delay: 0.5, type: 'spring', stiffness: 220, damping: 16 }} className="etiquette self-center p-6">
                      <Avatar n={vue.joueurs[siege(m.gage.joueur)].avatar} taille="5rem" />
                      <p className="mt-2 text-[1.25rem] font-bold text-[#b3201a]">Gage pour {nom(m.gage.joueur)}</p>
                      <p className="mt-1 text-[1.625rem] leading-snug font-bold">{m.gage.texte}</p>
                      {m.gage.statut !== 'en_cours' && <p className="mt-3 text-[1.25rem] font-bold">{m.gage.statut === 'fait' ? 'Relevé ! Bravo.' : 'Passé, sans rancune.'}</p>}
                    </motion.div>
                  )}
                </div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-end gap-3">
              {vue.phase === 'manche_finie' ? (
                <><p className="mr-auto font-bold">{vue.joueurs.filter((j) => j.pret || j.bot || !j.connecte).length} sur {n} prêts</p>
                  {vue.jeSuisHote && <button type="button" className="bouton" onClick={() => commander({ type: 'suite' })}>{m.derniereManche ? 'Voir le résultat final' : 'Manche suivante'}</button>}</>
              ) : vue.jeSuisHote && (
                <><button type="button" className="bouton bouton-calme" onClick={() => commander({ type: 'arreter' })}>Retour au salon</button>
                  <button type="button" className="bouton bouton-vif" onClick={() => commander({ type: 'lancer' })}>Revanche</button></>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="absolute inset-x-[10%] inset-y-[10%] rounded-[50%] border-[.5rem] border-encre bg-tapis" />
            <div className="absolute inset-0 flex items-center justify-center">
              {vue.phase === 'mission' || vue.phase === 'saboteur' ? (
                <div className="w-[46%] space-y-3 text-center">
                  {vue.phase === 'saboteur' ? (
                    <><Avatar n={vue.joueurs[siege(m.saboteur!)].avatar} taille="7rem" className="mx-auto" />
                      <p className="font-titre text-[1.875rem] leading-tight text-soleil">{nom(m.saboteur)} sabote la manche</p><p className="text-[1.25rem]">Une deuxième mission arrive…</p></>
                  ) : (
                    <><p className="font-titre text-[1.75rem] text-soleil">{pluriel(m.nbCartes, 'carte')} chacun</p>
                      <div className="space-y-2 text-left">{m.missions.map((x) => <MissionCarte key={x.id} mission={x} grand={m.missions.length === 1} />)}</div>
                      <Decompte vue={vue} /></>
                  )}
                </div>
              ) : (
                <div className="w-[27%] text-center">
                  <AnimatePresence mode="wait">
                    <motion.div key={`${vue.phase}-${m.pliNumero}`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                      {vue.phase === 'pli_fini' && r ? (
                        <><p className="font-titre text-[1.75rem] leading-tight text-soleil">{r.gagnant ? `${nom(r.gagnant)} remporte le pli${r.valeurPli > 1 ? ' double' : ''}` : 'Pli perdu pour tout le monde'}</p>
                          {r.notes.slice(0, 4).map((x) => <p key={x} className="mt-1 text-[1.0625rem] leading-tight font-bold">{x}</p>)}</>
                      ) : vue.phase === 'pli' ? <p className="font-titre text-[1.375rem] text-doux">Pli {m.pliNumero} sur {m.nbCartes}</p>
                        : <p className="font-titre text-[1.75rem] leading-tight">{vue.phase === 'paris' ? 'Faites vos paris' : 'Échange de cartes'}</p>}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </div>

            <AnimatePresence custom={vers}>
              {m.joues.map((x) => {
                const i = siege(x.joueur);
                const gagnante = vue.phase === 'pli_fini' && x.carte.uid === r?.uidGagnante;
                return (
                  <motion.div key={x.carte.uid} className="absolute z-10" style={{ width: n > 4 ? 'min(6.4%, 9.6vh)' : 'min(8%, 12vh)', x: '-50%', y: '-50%' }}
                    initial={{ ...place(i, n, 36.5, 39), scale: 0.4, opacity: 0 }}
                    animate={{ ...place(i, n, 18.5, 22), scale: gagnante ? 1.2 : 1, opacity: vue.phase === 'pli_fini' && !gagnante ? 0.6 : 1, zIndex: gagnante ? 20 : 10 }}
                    variants={{ sortie: (v: { left: string; top: string }) => ({ ...v, scale: 0.25, opacity: 0, transition: { duration: 0.35 } }) }} exit="sortie"
                    transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
                    <Carte carte={x.carte} speciales={vue.speciales} valeur={x.valeur} />
                    {x.cible && vue.phase === 'pli' && <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-md bg-encre px-2 font-bold whitespace-nowrap">vise {nom(x.cible)}</span>}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {vue.joueurs.map((j, i) => {
              const gagne = vue.phase === 'pli_fini' && r?.gagnant === j.id;
              const enParis = vue.phase === 'paris' || (vue.phase === 'echange' && m.pliNumero === 0);
              return (
                <div key={j.id} className="absolute z-10 w-[14.75rem] -translate-1/2" style={place(i, n, 36.5, 41)}>
                  <ReactionVolante reactions={reactions} joueur={j.id} />
                  <div className={`flex items-center gap-2.5 rounded-[1.125rem] border-[.18rem] border-encre p-2 transition-colors ${gagne ? 'bg-soleil text-encre' : 'bg-fond2'} ${j.attendu && vue.phase !== 'mission' ? 'appel' : ''} ${j.connecte || j.bot ? '' : 'opacity-60'}`}>
                    <Avatar n={j.avatar} taille="3.5rem" />
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="truncate text-[1.25rem] font-bold">{j.nom}</p>
                      <p className="chiffres flex items-center gap-1 text-[1.0625rem] font-bold whitespace-nowrap" aria-label={pluriel(j.pilis, 'Pili')}><PiliIcone taille="1.25rem" />{j.pilis}<span className="opacity-60">/{vue.config.seuil}</span></p>
                    </div>
                    {!['mission', 'saboteur'].includes(vue.phase) && (enParis && j.pari === null && j.aParie
                      ? <span className="font-titre text-[1.625rem]">✓</span>
                      : enParis && j.pari !== null ? <span className="font-titre text-[2rem] leading-none text-soleil">{j.pari}</span>
                      : <Score j={j} className="font-titre text-[1.625rem]" />)}
                    {vue.phase === 'mission' && j.pret && <span className="font-titre text-[1.5rem] text-soleil">✓</span>}
                  </div>
                  {j.cartesVisibles && <div className="mt-1 flex justify-center gap-1">{j.cartesVisibles.map((c) => <Jeton key={c.uid} carte={c} speciales={vue.speciales} />)}</div>}
                </div>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
}
