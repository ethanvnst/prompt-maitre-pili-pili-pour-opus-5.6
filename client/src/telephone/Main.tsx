import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import type { CarteVue, JoueurVue, MoiVue, VueSalon } from '../../../partage/types.ts';
import { agir, prevenir } from '../salon.ts';
import { jouerSon, vibrer } from '../sons.ts';
import { Carte, decrire } from '../ui/Carte.tsx';
import { pluriel } from '../ui/divers.tsx';
import { BarreReactions } from './Jeu.tsx';

/**
 * Plus la main est fournie, plus les cartes rétrécissent : le numéro reste toujours visible.
 * Une main entièrement cachée se fait petite pour laisser la place aux cartes des autres.
 */
const largeur = (n: number, dos: boolean) => (dos ? 'min(15vw, 9dvh, 76px)' : n >= 7 ? 'min(22vw, 14dvh, 112px)' : n === 6 ? 'min(24.5vw, 15dvh, 118px)' : 'min(27vw, 15.5dvh, 124px)');

function trier(main: CarteVue[], vue: VueSalon): CarteVue[] {
  const cle = (c: CarteVue) => {
    if (c.type === 'nombre') return c.valeur;
    if (c.type === 'joker') return 100;
    if (c.type === 'cachee') return 200;
    const s = vue.speciales.find((x) => x.id === c.speciale);
    return s?.effet === 'double' ? 90 : 60 + vue.speciales.findIndex((x) => x.id === c.speciale);
  };
  return [...main].sort((a, b) => cle(a) - cle(b));
}

export function ZoneJoueur({ vue, moi, joueur }: { vue: VueSalon; moi: MoiVue; joueur: JoueurVue }) {
  const [choix, setChoix] = useState<string[]>([]);
  const main = useMemo(() => (moi.ordreFige ? moi.main : trier(moi.main, vue)), [moi, vue.speciales]);
  const enPassage = moi.nbAPasser > 0;
  useEffect(() => { setChoix([]); }, [vue.phase, vue.manche?.pliNumero]);
  const choisies = choix.filter((u) => main.some((c) => c.uid === u));
  const carte = !enPassage ? main.find((c) => c.uid === choisies[0]) : undefined;
  const LARGEUR = largeur(main.length, main.every((c) => c.type === 'cachee'));
  const autorisee = (uid: string) => !moi.jouables || moi.jouables.includes(uid);

  const toucher = (uid: string) => {
    vibrer(12);
    if (enPassage) {
      setChoix((l) => (l.includes(uid) ? l.filter((x) => x !== uid) : [...l, uid].slice(-moi.nbAPasser)));
    } else if (!autorisee(uid)) prevenir('La mission interdit cette carte pour ce pli.');
    else setChoix((l) => (l[0] === uid ? [] : [uid]));
  };

  return (
    <div className="flex-none border-t-[3px] border-encre bg-tapis pt-2">
      <div className="px-3">
        {moi.precision ? <Preciser vue={vue} moi={moi} />
          : moi.parisPossibles ? <Parier vue={vue} moi={moi} />
          : enPassage ? (
            <button type="button" className="bouton bouton-vif w-full" disabled={choisies.length !== moi.nbAPasser} onClick={() => agir({ type: 'passer', uids: choisies })}>
              {choisies.length === moi.nbAPasser ? 'Donner' : `Choisis ${pluriel(moi.nbAPasser, 'carte')}`} à {vue.joueurs.find((j) => j.id === moi.passerA)?.nom}
            </button>
          ) : moi.jouables ? <Jouer vue={vue} moi={moi} joueur={joueur} carte={carte && autorisee(carte.uid) ? carte : undefined} />
          : <Attente vue={vue} joueur={joueur} />}
      </div>
      {main.length > 0 && (
        <ul className="mt-1 flex justify-center px-3 pt-4 pb-3" aria-label="Ta main">
          <AnimatePresence initial={false} mode="popLayout">
            {main.map((c, i) => {
              const levee = choisies.includes(c.uid);
              return (
                <motion.li key={c.uid} layout className="min-w-0" style={{ flex: i === main.length - 1 ? `0 0 ${LARGEUR}` : `0 1 calc(${LARGEUR} + 6px)` }}
                  initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0, transition: { duration: 0.18 } }} transition={{ type: 'spring', stiffness: 380, damping: 32, delay: vue.manche?.pliNumero ? 0 : i * 0.05 }}>
                  <button type="button" aria-pressed={levee} aria-label={decrire(c, vue.speciales)} onClick={() => toucher(c.uid)}
                    className="block rounded-xl transition-[transform,filter] duration-150" style={{ width: LARGEUR, transform: levee ? 'translateY(-16px)' : 'none', filter: moi.jouables && !autorisee(c.uid) ? 'brightness(.45)' : 'none' }}>
                    <Carte carte={c} speciales={vue.speciales} />
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

function Attente({ vue, joueur }: { vue: VueSalon; joueur: JoueurVue }) {
  const attendus = vue.joueurs.filter((j) => j.attendu && j.id !== joueur.id);
  const noms = attendus.length > 2 ? `${attendus.length} personnes` : attendus.map((j) => j.nom).join(' et ');
  const verbe = attendus.length > 1 ? 'choisissent' : 'choisit';
  const texte = vue.phase === 'pli_fini' || !attendus.length ? ' '
    : vue.phase === 'paris' ? `${noms} ${attendus.length > 1 ? 'parient' : 'parie'}…`
    : vue.phase === 'echange' ? `${noms} ${verbe} quoi donner…` : `${noms} ${verbe} une carte…`;
  return (
    <div className="flex min-h-[76px] flex-col justify-end gap-1.5">
      {texte.trim() ? <p className="text-center leading-tight font-bold">{texte}</p> : <Bilan j={joueur} />}
      <BarreReactions />
    </div>
  );
}

function Parier({ vue, moi }: { vue: VueSalon; moi: MoiVue }) {
  const [valeur, setValeur] = useState<number | null>(null);
  const total = vue.manche!.totalPlis;
  const voisin = moi.pariPour ? vue.joueurs.find((j) => j.id === moi.pariPour)?.nom : null;
  return (
    <div>
      <p className="mb-2 text-center leading-tight font-bold">{voisin ? `Combien de plis pour ${voisin} ?` : 'Combien de plis vas-tu remporter ?'}</p>
      <div className="flex gap-1.5" role="radiogroup" aria-label="Ton pari">
        {Array.from({ length: total + 1 }, (_, v) => {
          const bloque = moi.parisBloques.find((b) => b.valeur === v);
          const possible = moi.parisPossibles!.includes(v);
          return (
            <button key={v} type="button" role="radio" aria-checked={valeur === v} aria-label={possible ? String(v) : `${v}, interdit`}
              onClick={() => (possible ? (vibrer(12), setValeur(v)) : prevenir(bloque ? `${bloque.raison}.` : 'Pari interdit.'))}
              className={`relative h-[54px] min-w-0 flex-1 overflow-hidden rounded-xl border-[2.5px] border-encre font-titre text-[1.375rem] leading-none ${!possible ? 'bg-fond2 text-doux/60' : valeur === v ? 'bg-soleil text-encre' : 'bg-craie text-encre'}`}>
              {v}
              {!possible && <span className="absolute inset-x-1 top-1/2 h-[3px] -rotate-[30deg] rounded bg-vif" />}
            </button>
          );
        })}
      </div>
      <button type="button" className="bouton bouton-vif mt-2 w-full" disabled={valeur === null} onClick={() => { jouerSon('pari'); void agir({ type: 'parier', valeur: valeur! }); }}>
        {valeur === null ? 'Choisis un nombre' : `Parier ${pluriel(valeur, 'pli')}`}
      </button>
    </div>
  );
}

function ChoixCible({ vue, moi, valeur, onChange }: { vue: VueSalon; moi: MoiVue; valeur: string | null; onChange: (id: string) => void }) {
  return (
    <div className="mb-2 flex flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="Qui viser ?">
      {vue.joueurs.filter((j) => j.id !== moi.id).map((j) => (
        <button key={j.id} type="button" role="radio" aria-checked={valeur === j.id} onClick={() => onChange(j.id)}
          className={`min-h-11 rounded-xl border-[2.5px] border-encre px-3 font-bold ${valeur === j.id ? 'bg-soleil text-encre' : 'bg-craie text-encre'}`}>{j.nom}</button>
      ))}
    </div>
  );
}

function ChoixJoker({ valeur, onChange }: { valeur: number; onChange: (v: number) => void }) {
  const raccourci = 'h-11 w-12 flex-none rounded-xl border-[2.5px] border-encre bg-craie font-titre text-encre';
  return (
    <div className="mb-1 flex items-center gap-3">
      <button type="button" className={raccourci} onClick={() => onChange(0)}>0</button>
      <input type="range" min={0} max={56} value={valeur} onChange={(e) => onChange(Number(e.target.value))} aria-label="Valeur du Joker" />
      <button type="button" className={raccourci} onClick={() => onChange(56)}>56</button>
    </div>
  );
}

const ChoixDouble = ({ valeurs, valeur, onChange }: { valeurs: number[]; valeur: number | null; onChange: (v: number) => void }) => (
  <div className="mb-2 flex gap-2" role="radiogroup" aria-label="Quelle valeur ?">
    {valeurs.map((v) => <button key={v} type="button" role="radio" aria-checked={valeur === v} onClick={() => onChange(v)} className={`h-12 flex-1 rounded-xl border-[2.5px] border-encre font-titre text-xl text-encre ${valeur === v ? 'bg-soleil' : 'bg-craie'}`}>{v}</button>)}
  </div>
);

/** Où j'en suis par rapport à mon pari, sans calcul mental. */
function Bilan({ j }: { j: JoueurVue }) {
  if (j.pari === null) return null;
  const reste = j.pari - j.plis;
  return (
    <p className="mb-1.5 text-center leading-tight font-bold">
      Pari {j.pari}, pris {j.plis} : <span className="text-soleil">{reste > 0 ? `encore ${reste}` : reste === 0 ? 'compte bon' : `${-reste} de trop`}</span>
    </p>
  );
}

function Jouer({ vue, moi, joueur, carte }: { vue: VueSalon; moi: MoiVue; joueur: JoueurVue; carte: CarteVue | undefined }) {
  const [joker, setJoker] = useState(56);
  const [double, setDouble] = useState<number | null>(null);
  const [cible, setCible] = useState<string | null>(null);
  const s = carte?.type === 'speciale' ? vue.speciales.find((x) => x.id === carte.speciale) : undefined;
  const vise = (s?.effet === 'baillon' || s?.effet === 'troc') && vue.joueurs.length > 2;
  const manque = !carte || (s?.effet === 'double' && double === null) || (vise && !cible);
  const jouer = () => {
    if (!carte || manque) return;
    jouerSon('carte');
    void agir({
      type: 'jouer', uid: carte.uid,
      ...(carte.type === 'joker' ? { valeur: joker } : s?.effet === 'double' ? { valeur: double! } : {}),
      ...(vise ? { cible: cible! } : {}),
    });
  };
  const libelle = !carte ? 'À toi ! Choisis une carte'
    : carte.type === 'nombre' ? `Jouer le ${carte.valeur}`
    : carte.type === 'joker' ? `Jouer le Joker à ${joker}`
    : carte.type === 'cachee' ? 'Jouer cette carte cachée'
    : s?.effet === 'double' ? (double === null ? 'Choisis sa valeur' : `Jouer à ${double}`)
    : vise ? (cible ? `${s!.nom} sur ${vue.joueurs.find((j) => j.id === cible)?.nom}` : 'Qui viser ?') : `Jouer ${s?.nom}`;
  return (
    <div>
      {s && <p className="mb-1.5 text-center leading-tight font-bold">{s.texte}</p>}
      {carte?.type === 'joker' && <ChoixJoker valeur={joker} onChange={setJoker} />}
      {s?.effet === 'double' && <ChoixDouble valeurs={s.valeurs!} valeur={double} onChange={setDouble} />}
      {vise && <ChoixCible vue={vue} moi={moi} valeur={cible} onChange={setCible} />}
      {!s && carte?.type !== 'joker' && <Bilan j={joueur} />}
      <button type="button" className="bouton bouton-vif w-full" disabled={manque} onClick={jouer}>{libelle}</button>
    </div>
  );
}

/** Une carte jouée à l'aveugle s'est révélée être un Joker ou une spéciale : il reste un choix à faire. */
function Preciser({ vue, moi }: { vue: VueSalon; moi: MoiVue }) {
  const p = moi.precision!;
  const [joker, setJoker] = useState(56);
  const [cible, setCible] = useState<string | null>(null);
  const [double, setDouble] = useState<number | null>(null);
  const pret = p.genre === 'joker' || (p.genre === 'double' ? double !== null : cible !== null);
  const s = p.carte.type === 'speciale' ? vue.speciales.find((x) => x.id === (p.carte as { speciale: string }).speciale) : undefined;
  return (
    <div className="flex items-center gap-3">
      <Carte carte={p.carte} speciales={vue.speciales} valeur={p.genre === 'joker' ? joker : double} className="w-[4.5rem] flex-none self-start" />
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 leading-tight font-bold">Surprise : {decrire(p.carte, vue.speciales)} ! {s?.texte}</p>
        {p.genre === 'joker' && <ChoixJoker valeur={joker} onChange={setJoker} />}
        {p.genre === 'double' && <ChoixDouble valeurs={p.valeurs!} valeur={double} onChange={setDouble} />}
        {p.genre === 'cible' && <ChoixCible vue={vue} moi={moi} valeur={cible} onChange={setCible} />}
        <button type="button" className="bouton bouton-vif w-full" disabled={!pret}
          onClick={() => agir({ type: 'preciser', ...(p.genre === 'cible' ? { cible: cible! } : { valeur: p.genre === 'joker' ? joker : double! }) })}>
          {p.genre === 'joker' ? `Annoncer ${joker}` : 'Valider'}
        </button>
      </div>
    </div>
  );
}
