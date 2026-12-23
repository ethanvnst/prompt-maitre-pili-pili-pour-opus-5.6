import { readFileSync } from 'node:fs';
import { validerCatalogue } from '../partage/catalogue.ts';
import { configParDefaut } from '../partage/config.ts';
import { Partie } from '../partage/moteur.ts';
import type { Carte, Config, JoueurInit, MissionDef, Mode } from '../partage/types.ts';

const lire = (f: string) => JSON.parse(readFileSync(new URL(`../donnees/${f}`, import.meta.url), 'utf8'));
export const catalogue = validerCatalogue(lire('missions.json'), lire('speciales.json'), lire('gages.json'));

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function graine(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const joueurs = (n: number): JoueurInit[] =>
  Array.from({ length: n }, (_, i) => ({ id: 'ABCDEFGH'[i], nom: `J${'ABCDEFGH'[i]}`, avatar: i, bot: false }));

const num = (valeur: number, uid: string): Carte => ({ uid, type: 'nombre', valeur });

/** Fabrique une carte à partir de 12, 'joker' ou l'id d'une spéciale. */
export function carte(x: number | string, uid: string): Carte {
  if (typeof x === 'number') return num(x, uid);
  return x === 'joker' ? { uid, type: 'joker' } : { uid, type: 'speciale', speciale: x };
}

/**
 * Partie figée : A est donneur (donc B parie et joue en premier), la mission est imposée et les mains sont connues.
 * Les uid valent « A0, A1… » dans l'ordre fourni.
 */
export function partieFigee(ids: string[], mains: Record<string, (number | string)[]>, config: Partial<Config> = {}, mode: Mode = 'classique') {
  const n = Object.keys(mains).length;
  const nb = mains.A.length;
  const choisies: MissionDef[] = ids.map((id) => ({ ...catalogue.missions.find((m) => m.id === id)!, variantes: [nb] }));
  const [premiere, ...suite] = choisies;
  const p = new Partie(joueurs(n), { ...configParDefaut(mode), cumul: 'jamais', ...config }, { ...catalogue, missions: [{ ...premiere, boite: mode === 'extra' ? 'extra' : 'classique' }] }, () => 0);
  const m = p.manche;
  for (const s of suite) {
    const { variantes, ...reste } = s;
    m.missions.push({ ...reste, cartes: variantes[0] });
    m.effets = { ...m.effets, ...s.effets };
  }
  p.avancer();
  for (const [id, liste] of Object.entries(mains)) m.mains[id] = liste.map((x, i) => carte(x, `${id}${i}`));
  return p;
}

export const parier = (p: Partie, paris: Record<string, number>) => {
  for (const id of p.manche.ordre) p.agir(id, { type: 'parier', valeur: paris[id] });
};
export const jouerPli = (p: Partie, cartes: [string, { valeur?: number; cible?: string }?][]) => {
  for (const [uid, options] of cartes) p.agir(uid[0], { type: 'jouer', uid, ...options });
};
