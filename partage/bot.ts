import type { Action, Carte, CarteVue, SpecialeDef, VuePartie } from './types.ts';

/**
 * Robot de table. Il ne reçoit que la vue masquée de son siège, exactement comme un téléphone :
 * il ne peut donc pas tricher.
 */
export function choisirAction(vue: VuePartie, hasard: () => number = Math.random): Action | null {
  const moi = vue.moi;
  const manche = vue.manche;
  if (!moi || !manche) return null;
  const moiJoueur = vue.joueurs.find((j) => j.id === moi.id)!;
  if (!moiJoueur.attendu) return null;
  const pif = <T>(l: T[]): T => l[Math.floor(hasard() * l.length)];
  const autres = vue.joueurs.filter((j) => j.id !== moi.id);
  const force = (c: CarteVue) => forceCarte(c, vue);

  switch (vue.phase) {
    case 'mission':
    case 'manche_finie':
      return { type: 'pret' };
    case 'saboteur':
      return { type: 'saboter', index: Math.floor(hasard() * manche.choixSaboteur!.length) };
    case 'echange': {
      // On se débarrasse des cartes du milieu : les plus dures à placer.
      const tri = [...moi.main].sort((a, b) => Math.abs(force(a) - 0.5) - Math.abs(force(b) - 0.5));
      return { type: 'passer', uids: tri.slice(0, moi.nbAPasser).map((c) => c.uid) };
    }
    case 'paris': {
      const n = vue.joueurs.length;
      let espere = 0;
      if (moi.main.some((c) => c.type !== 'cachee')) {
        for (const c of moi.main) espere += c.type === 'cachee' ? 1 / n : Math.pow(force(c), Math.max(1, (n - 1) * 0.75));
      } else espere = manche.totalPlis / n;
      espere += (hasard() - 0.5) * 0.5;
      const possibles = moi.parisPossibles!;
      return { type: 'parier', valeur: possibles.reduce((a, b) => (Math.abs(b - espere) < Math.abs(a - espere) ? b : a)) };
    }
    case 'pli': {
      const veutGagner = moiJoueur.pari === null || moiJoueur.plis < moiJoueur.pari;
      const annoncer = (c: Carte): { valeur?: number; cible?: string } => {
        if (c.type === 'joker') {
          const cible = manche.missions.some((m) => m.effets.gagnant?.regle === 'proche') ? 28 : null;
          const basse = manche.regleGagnant.includes('basse');
          return { valeur: veutGagner ? cible ?? (basse ? 0 : 56) : basse ? 56 : 0 };
        }
        if (c.type !== 'speciale') return {};
        const s = vue.speciales.find((x) => x.id === c.speciale)!;
        if (s.effet === 'double') return { valeur: veutGagner ? Math.max(...s.valeurs!) : Math.min(...s.valeurs!) };
        if (s.effet === 'baillon' || s.effet === 'troc') return { cible: pif(autres).id };
        return {};
      };
      if (moi.precision) return { type: 'preciser', ...annoncer(moi.precision.carte) };
      const possibles = moi.main.filter((c) => moi.jouables!.includes(c.uid));
      const tri = [...possibles].sort((a, b) => force(a) - force(b));
      const aBattre = Math.max(-1, ...manche.joues.filter((j) => j.carte.type !== 'cachee').map((j) => force(j.carte)));
      const gagnantes = tri.filter((c) => force(c) > aBattre);
      const perdantes = tri.filter((c) => force(c) <= aBattre);
      const dernier = manche.joues.length === vue.joueurs.length - 1;
      const choix = veutGagner
        ? gagnantes.length ? (dernier ? gagnantes[0] : gagnantes[gagnantes.length - 1]) : tri[0]
        : perdantes.length ? perdantes[perdantes.length - 1] : tri[0];
      return { type: 'jouer', uid: choix.uid, ...(choix.type === 'cachee' ? {} : annoncer(choix)) };
    }
    default:
      return null;
  }
}

/** Force estimée de 0 (perd toujours) à 1 (gagne presque sûrement) selon la règle active. */
function forceCarte(c: CarteVue, vue: VuePartie): number {
  if (c.type === 'cachee') return 0.5;
  if (c.type === 'joker') return 0.98;
  let v: number;
  if (c.type === 'speciale') {
    const s: SpecialeDef | undefined = vue.speciales.find((x) => x.id === c.speciale);
    if (s?.effet !== 'double') return 0;
    v = Math.max(...s.valeurs!);
  } else v = c.valeur;
  const g = vue.manche!.missions.find((m) => m.effets.gagnant)?.effets.gagnant;
  switch (g?.regle) {
    case 'basse': return 1 - v / 56;
    case 'milieu': return 1 - Math.abs(v - 28) / 28;
    case 'proche': return 1 - Math.abs(v - (g.cible ?? 28)) / 40;
    case 'alternance': return vue.phase === 'pli' && vue.manche!.pliNumero % 2 === 0 ? 1 - v / 56 : v / 56;
    case 'atout': return (g.atout === 'pairs' ? v % 2 === 0 : v % 10 === 0) ? 0.6 + v / 140 : v / 140;
    default: return v / 56;
  }
}
