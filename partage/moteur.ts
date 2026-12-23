import type {
  Action, Carte, CarteJoueeVue, CarteVue, Catalogue, Config, Effets, Evenement, JoueurInit, JoueurVue,
  LigneScore, MancheVue, Mission, MissionDef, MoiVue, Phase, Precision, SpecialeDef, TypeEvenement, VuePartie,
} from './types.ts';

export class ActionRefusee extends Error {}
const refuser = (texte: string): never => { throw new ActionRefusee(texte); };

type Hasard = () => number;

interface CarteJouee { joueur: string; carte: Carte; valeur: number; cible: string | null }

interface Manche {
  numero: number;
  donneur: string;
  saboteur: string | null;
  choixSaboteur: Mission[] | null;
  missions: Mission[];
  effets: Effets;
  nbCartes: number;
  mains: Record<string, Carte[]>;
  /** paris[x] = nombre de plis que x doit remporter. */
  paris: Record<string, number>;
  ontParie: string[];
  parisTermines: boolean;
  dernierPari: number | null;
  echangeFait: Record<string, string[]>;
  plis: Record<string, number>;
  pliNumero: number;
  ordre: string[];
  joues: CarteJouee[];
  enPrecision: Record<string, Carte>;
  resultatPli: MancheVue['resultatPli'];
  malus: { joueur: string; raison: string }[];
  scores: LigneScore[] | null;
  gage: MancheVue['gage'];
  derniereManche: boolean;
}

export function melanger<T>(liste: readonly T[], hasard: Hasard): T[] {
  const r = [...liste];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Deux missions se cumulent si elles ne touchent pas au même aspect du jeu. */
export function compatibles(a: MissionDef | Mission, b: MissionDef | Mission): boolean {
  if (a.id === b.id) return false;
  if (a.imposeCartes && b.imposeCartes) return false;
  for (const cle of Object.keys(a.effets)) if (cle in b.effets) return false;
  const e = { ...a.effets, ...b.effets };
  // « La plus haute ou la plus basse » suppose de connaître sa main.
  const mainInconnue = e.vision === 'front' || e.vision === 'aveugle' || e.vision === 'mystere';
  if (mainInconnue && e.jeu?.obligation === 'haute_ou_basse') return false;
  return true;
}

export function composerPaquet(config: Config, speciales: SpecialeDef[]): Omit<Carte, 'uid'>[] {
  const retirees = config.mode === 'extra' ? new Set(config.valeursRetirees) : new Set<number>();
  const paquet: Omit<Carte, 'uid'>[] = [];
  for (let v = 1; v <= 55; v++) if (!retirees.has(v)) paquet.push({ type: 'nombre', valeur: v } as Omit<Carte, 'uid'>);
  if (config.mode !== 'extra') paquet.push({ type: 'joker' });
  if (config.mode !== 'classique') {
    for (const s of speciales) paquet.push({ type: 'speciale', speciale: s.id } as Omit<Carte, 'uid'>);
  }
  return paquet;
}

export function composerPioche(config: Config, missions: MissionDef[]): Mission[] {
  const boites = new Set<string>(config.mode === 'fusion' ? ['classique', 'extra'] : [config.mode]);
  if (config.missionsMaison) boites.add('maison');
  const deployer = (defs: MissionDef[]) =>
    defs.flatMap(({ variantes, ...m }) => variantes.map((cartes): Mission => ({ ...m, cartes })));
  const disponibles = missions.filter((m) => boites.has(m.boite));
  const retenues = disponibles.filter((m) => !config.missionsExclues.includes(m.id));
  return deployer(retenues.length ? retenues : disponibles);
}

const DIZAINE = (v: number) => v > 0 && v % 10 === 0;

export class Partie {
  readonly joueurs: (JoueurInit & { pilis: number })[];
  readonly config: Config;
  phase: Phase = 'mission';
  manche!: Manche;
  gagnants: string[] = [];
  evenements: Evenement[] = [];
  /** Change à chaque transition : sert à annuler les minuteries périmées. */
  etape = 0;
  prets = new Set<string>();

  private readonly catalogue: Catalogue;
  private readonly hasard: Hasard;
  private readonly premierDonneur: number;
  private pioche: Mission[] = [];
  private gages: string[] = [];
  private compteurUid = 0;
  private compteurEvenement = 0;
  private readonly speciales: Map<string, SpecialeDef>;

  constructor(joueurs: JoueurInit[], config: Config, catalogue: Catalogue, hasard: Hasard = Math.random) {
    if (joueurs.length < 2 || joueurs.length > 8) refuser('Il faut entre 2 et 8 personnes.');
    this.joueurs = joueurs.map((j) => ({ ...j, pilis: 0 }));
    this.config = config;
    this.catalogue = catalogue;
    this.hasard = hasard;
    this.speciales = new Map(catalogue.speciales.map((s) => [s.id, s]));
    this.premierDonneur = Math.floor(hasard() * joueurs.length);
    this.demarrerManche(1);
  }

  // ————————————————————————————————————————————— utilitaires

  private get ids() { return this.joueurs.map((j) => j.id); }
  private joueur(id: string) {
    return this.joueurs.find((j) => j.id === id) ?? refuser('Cette personne ne joue pas dans cette partie.');
  }
  private nom(id: string) { return this.joueur(id).nom; }
  /** Décalage de siège : +1 = voisin de gauche (sens du jeu). */
  private voisin(id: string, pas: number) {
    const n = this.joueurs.length;
    const i = this.joueurs.findIndex((j) => j.id === id);
    return this.joueurs[(((i + pas) % n) + n) % n].id;
  }
  private depuis(id: string) { return this.ids.map((_, i) => this.voisin(id, i)); }
  private dire(type: TypeEvenement, texte: string) {
    this.evenements.push({ id: ++this.compteurEvenement, type, texte });
    if (this.evenements.length > 12) this.evenements.shift();
  }
  private passerA(phase: Phase) {
    this.phase = phase;
    this.etape++;
    this.prets.clear();
  }

  // ————————————————————————————————————————————— préparation de la manche

  private piocherMission(filtre: (m: Mission) => boolean): Mission | null {
    for (let essai = 0; essai < 2; essai++) {
      const i = this.pioche.findIndex(filtre);
      if (i >= 0) return this.pioche.splice(i, 1)[0];
      this.pioche = melanger(composerPioche(this.config, this.catalogue.missions), this.hasard);
    }
    return null;
  }

  private capCartes() {
    const taille = composerPaquet(this.config, this.catalogue.speciales).length;
    return Math.min(7, Math.floor(taille / this.joueurs.length));
  }

  /** Qui a le plus de Pilis sabote ; à égalité, la première personne concernée à partir du donneur. */
  private designerSaboteur(donneur: string) {
    const max = Math.max(...this.joueurs.map((j) => j.pilis));
    return this.depuis(donneur).find((id) => this.joueur(id).pilis === max)!;
  }

  private demarrerManche(numero: number) {
    const donneur = this.joueurs[(this.premierDonneur + numero - 1) % this.joueurs.length].id;
    const premiere = this.piocherMission(() => true)!;
    const vide = () => Object.fromEntries(this.ids.map((id) => [id, 0]));
    this.manche = {
      numero, donneur, saboteur: null, choixSaboteur: null, missions: [premiere], effets: premiere.effets,
      nbCartes: 0, mains: Object.fromEntries(this.ids.map((id) => [id, []])), paris: {}, ontParie: [],
      parisTermines: false, dernierPari: null, echangeFait: {}, plis: vide(), pliNumero: 0, ordre: [], joues: [],
      enPrecision: {}, resultatPli: null, malus: [], scores: null, gage: null, derniereManche: false,
    };
    this.dire('mission', `Manche ${numero} : ${premiere.nom}`);

    const compatible = (m: Mission) => compatibles(premiere, m);
    if (this.config.cumul === 'saboteur') {
      const options: Mission[] = [];
      for (let i = 0; i < 3; i++) {
        const m = this.piocherMission((x) => compatible(x) && !options.some((o) => o.id === x.id));
        if (m) options.push(m);
      }
      if (options.length) {
        this.manche.saboteur = this.designerSaboteur(donneur);
        this.manche.choixSaboteur = options;
        this.fixerCartes();
        this.passerA('saboteur');
        return;
      }
    } else if (this.config.cumul === 'auto') {
      const seconde = this.piocherMission(compatible);
      if (seconde) this.ajouterMission(seconde);
    }
    this.fixerCartes();
    this.passerA('mission');
  }

  private ajouterMission(m: Mission) {
    this.manche.missions.push(m);
    this.manche.effets = { ...this.manche.effets, ...m.effets };
  }

  private fixerCartes() {
    const [premiere] = this.manche.missions;
    const imposee = this.manche.missions.find((m) => m.imposeCartes);
    this.manche.nbCartes = Math.max(1, Math.min(this.capCartes(), (imposee ?? premiere).cartes));
  }

  private distribuer() {
    const m = this.manche;
    const paquet = melanger(composerPaquet(this.config, this.catalogue.speciales), this.hasard);
    for (const id of this.depuis(this.voisin(m.donneur, 1))) {
      m.mains[id] = paquet.splice(0, m.nbCartes).map((c) => ({ ...c, uid: `c${++this.compteurUid}` }) as Carte);
      if (m.effets.vision === 'mystere') m.mains[id][Math.floor(this.hasard() * m.nbCartes)].mystere = true;
    }
    this.dire('distribution', `${m.nbCartes} cartes chacun`);
    if (m.effets.echange?.quand === 'avant_pari') this.passerA('echange');
    else this.ouvrirParis();
  }

  // ————————————————————————————————————————————— paris

  private ouvrirParis() {
    this.manche.ordre = this.depuis(this.voisin(this.manche.donneur, 1));
    this.passerA('paris');
  }

  private get totalPlis() {
    return this.manche.nbCartes + (this.manche.effets.dernierPliDouble ? 1 : 0);
  }

  private beneficiaire(parieur: string) {
    return this.manche.effets.pari?.pourVoisin ? this.voisin(parieur, 1) : parieur;
  }

  private analyserParis(id: string): { possibles: number[]; bloques: { valeur: number; raison: string }[] } {
    const m = this.manche;
    const e = m.effets.pari;
    const total = this.totalPlis;
    const tous = Array.from({ length: total + 1 }, (_, i) => i);
    const bloques: { valeur: number; raison: string }[] = [];
    let possibles = tous.filter((v) => {
      if (e?.interdits?.includes(v)) { bloques.push({ valeur: v, raison: 'Interdit par la mission' }); return false; }
      if (e?.differentDuPrecedent && v === m.dernierPari) { bloques.push({ valeur: v, raison: 'Déjà parié juste avant toi' }); return false; }
      return true;
    });
    if (!possibles.length) { possibles = tous; bloques.length = 0; }
    const dernier = m.ontParie.length === this.joueurs.length - 1 && !m.ontParie.includes(id);
    if (this.config.sommeInterdite && !e?.simultane && dernier) {
      const interdit = total - Object.values(m.paris).reduce((a, b) => a + b, 0);
      if (possibles.includes(interdit) && possibles.length > 1) {
        possibles = possibles.filter((v) => v !== interdit);
        bloques.push({ valeur: interdit, raison: `Le total des paris ferait ${total}, pile le nombre de plis` });
      }
    }
    return { possibles, bloques };
  }

  private parier(id: string, valeur: number) {
    const m = this.manche;
    if (!this.analyserParis(id).possibles.includes(valeur)) refuser('Ce pari est interdit pour cette manche.');
    m.paris[this.beneficiaire(id)] = valeur;
    m.ontParie.push(id);
    m.dernierPari = valeur;
    this.etape++;
    if (!m.effets.pari?.simultane) {
      const pour = m.effets.pari?.pourVoisin ? ` pour ${this.nom(this.beneficiaire(id))}` : '';
      this.dire('pari', `${this.nom(id)} parie ${valeur}${pour}`);
    }
    if (m.ontParie.length < this.joueurs.length) return;
    m.parisTermines = true;
    if (m.effets.pari?.simultane && !m.effets.pari.caches) this.dire('paris_reveles', 'Paris révélés !');
    const x = m.effets.echange;
    if (x?.quand === 'apres_pari') {
      if (x.quoi === 'cartes') { this.passerA('echange'); return; }
      this.tournerMains(x.vers);
    }
    this.commencerPli(this.voisin(m.donneur, 1));
  }

  // ————————————————————————————————————————————— échanges

  private tournerMains(vers: 'gauche' | 'droite' | 'hasard') {
    const m = this.manche;
    const avant = { ...m.mains };
    if (vers === 'hasard') {
      // Un cycle sur un ordre mélangé : personne ne récupère sa propre main.
      const cycle = melanger(this.ids, this.hasard);
      cycle.forEach((id, i) => { m.mains[cycle[(i + 1) % cycle.length]] = avant[id]; });
    } else {
      for (const id of this.ids) m.mains[this.voisin(id, vers === 'gauche' ? 1 : -1)] = avant[id];
    }
    this.dire('echange', vers === 'hasard' ? 'Les mains sont mélangées !' : `Toutes les mains passent à ${vers} !`);
  }

  private get nbAPasser() {
    return Math.min(this.manche.effets.echange?.nombre ?? 1, this.manche.nbCartes);
  }

  private passer(id: string, uids: string[]) {
    const m = this.manche;
    const uniques = [...new Set(uids)];
    if (uniques.length !== this.nbAPasser || !uniques.every((u) => m.mains[id].some((c) => c.uid === u))) {
      refuser(`Choisis ${this.nbAPasser} carte${this.nbAPasser > 1 ? 's' : ''} à donner.`);
    }
    m.echangeFait[id] = uniques;
    this.etape++;
    if (Object.keys(m.echangeFait).length < this.joueurs.length) return;
    const pas = m.effets.echange!.vers === 'droite' ? -1 : 1;
    const partantes = Object.fromEntries(this.ids.map((j) => [j, m.mains[j].filter((c) => m.echangeFait[j].includes(c.uid))]));
    for (const j of this.ids) m.mains[j] = m.mains[j].filter((c) => !m.echangeFait[j].includes(c.uid));
    for (const j of this.ids) m.mains[this.voisin(j, pas)].push(...partantes[j]);
    this.dire('echange', 'Les cartes ont changé de main');
    if (m.effets.echange!.quand === 'avant_pari') this.ouvrirParis();
    else this.commencerPli(this.voisin(m.donneur, 1));
  }

  // ————————————————————————————————————————————— plis

  private commencerPli(meneur: string) {
    const m = this.manche;
    m.pliNumero++;
    m.ordre = this.depuis(meneur);
    m.joues = [];
    m.resultatPli = null;
    this.passerA('pli');
  }

  private bornes(c: Carte): [number, number] {
    if (c.type === 'nombre') return [c.valeur, c.valeur];
    if (c.type === 'joker') return [0, 56];
    const s = this.speciales.get(c.speciale);
    return s?.effet === 'double' && s.valeurs ? [Math.min(...s.valeurs), Math.max(...s.valeurs)] : [0, 0];
  }

  jouables(id: string): string[] {
    const main = this.manche.mains[id];
    const o = this.manche.effets.jeu?.obligation;
    if (!main.length) return [];
    if (o === 'extremites') return [...new Set([main[0].uid, main[main.length - 1].uid])];
    if (o === 'haute_ou_basse') {
      const bas = Math.min(...main.map((c) => this.bornes(c)[0]));
      const haut = Math.max(...main.map((c) => this.bornes(c)[1]));
      return main.filter((c) => this.bornes(c)[0] === bas || this.bornes(c)[1] === haut).map((c) => c.uid);
    }
    return main.map((c) => c.uid);
  }

  /** Ce qu'il reste à annoncer pour jouer cette carte, ou null si elle se suffit. */
  private besoinPrecision(id: string, c: Carte): Precision | null {
    if (c.type === 'joker') return { carte: c, genre: 'joker' };
    if (c.type !== 'speciale') return null;
    const s = this.speciales.get(c.speciale)!;
    if (s.effet === 'double') return { carte: c, genre: 'double', valeurs: s.valeurs };
    if ((s.effet === 'baillon' || s.effet === 'troc') && this.joueurs.length > 2) return { carte: c, genre: 'cible' };
    return null;
  }

  private lirePrecision(id: string, p: Precision, valeur?: number, cible?: string): { valeur: number; cible: string | null } | null {
    if (p.genre === 'cible') {
      if (cible === undefined) return null;
      if (cible === id || !this.ids.includes(cible)) refuser('Choisis une autre personne.');
      return { valeur: 0, cible };
    }
    if (valeur === undefined) return null;
    const ok = p.genre === 'joker' ? Number.isInteger(valeur) && valeur >= 0 && valeur <= 56 : p.valeurs!.includes(valeur);
    if (!ok) refuser(p.genre === 'joker' ? 'Le Joker vaut de 0 à 56.' : `Choisis ${p.valeurs!.join(' ou ')}.`);
    return { valeur, cible: null };
  }

  private jouer(id: string, uid: string, valeur?: number, cible?: string) {
    const m = this.manche;
    const carte = m.mains[id].find((c) => c.uid === uid) ?? refuser("Cette carte n'est pas dans ta main.");
    if (!this.jouables(id).includes(uid)) refuser('La mission interdit cette carte pour ce pli.');
    const besoin = this.besoinPrecision(id, carte);
    const precision = besoin ? this.lirePrecision(id, besoin, valeur, cible) : null;
    m.mains[id] = m.mains[id].filter((c) => c.uid !== uid);
    this.etape++;
    if (besoin && !precision) { m.enPrecision[id] = carte; return; }
    this.poser(id, carte, precision);
  }

  private preciser(id: string, valeur?: number, cible?: string) {
    const carte = this.manche.enPrecision[id];
    const precision = this.lirePrecision(id, this.besoinPrecision(id, carte)!, valeur, cible)
      ?? refuser('Il manque ton choix pour cette carte.');
    delete this.manche.enPrecision[id];
    this.etape++;
    this.poser(id, carte, precision);
  }

  private poser(id: string, carte: Carte, precision: { valeur: number; cible: string | null } | null) {
    const m = this.manche;
    let cible = precision?.cible ?? null;
    if (carte.type === 'speciale' && !cible) {
      const effet = this.speciales.get(carte.speciale)!.effet;
      if (effet === 'baillon' || effet === 'troc') cible = this.voisin(id, 1); // à deux, la cible est évidente
    }
    m.joues.push({ joueur: id, carte, valeur: precision?.valeur ?? (carte.type === 'nombre' ? carte.valeur : 0), cible });
    if (!m.effets.jeu?.simultane) this.annoncerCarte(m.joues[m.joues.length - 1]);
    if (m.joues.length === this.joueurs.length) this.resoudrePli();
  }

  private annoncerCarte(j: CarteJouee) {
    if (j.carte.type === 'nombre') this.dire('carte', `${this.nom(j.joueur)} joue ${j.valeur}`);
    else if (j.carte.type === 'joker') this.dire('special', `${this.nom(j.joueur)} : Joker à ${j.valeur} !`);
    else {
      const s = this.speciales.get(j.carte.speciale)!;
      const suite = s.effet === 'double' ? ` à ${j.valeur}` : j.cible ? ` sur ${this.nom(j.cible)}` : '';
      this.dire('special', `${this.nom(j.joueur)} : ${s.nom}${suite} !`);
    }
  }

  private resoudrePli() {
    const m = this.manche;
    if (m.effets.jeu?.simultane) {
      // Les choix simultanés arrivent dans le désordre : on rétablit l'ordre de table pour départager les égalités.
      m.joues.sort((a, b) => m.ordre.indexOf(a.joueur) - m.ordre.indexOf(b.joueur));
      for (const j of m.joues) if (j.carte.type !== 'nombre') this.annoncerCarte(j);
    }
    const notes: string[] = [];
    const effet = (j: CarteJouee) => (j.carte.type === 'speciale' ? this.speciales.get(j.carte.speciale)!.effet : null);
    const avec = (e: string) => m.joues.filter((j) => effet(j) === e);

    const muselees = new Set(avec('baillon').map((j) => j.cible));
    for (const id of muselees) if (id) notes.push(`La carte de ${this.nom(id)} est bâillonnée`);
    const candidates = m.joues.filter((j) => (effet(j) === null || effet(j) === 'double') && !muselees.has(j.joueur));
    const inverse = avec('inversion').length % 2 === 1;
    if (inverse) notes.push("Volte-face : l'ordre est inversé");

    const gagnante = this.meilleure(candidates, inverse);
    let gagnant = gagnante?.joueur ?? null;
    if (!gagnant) notes.push('Aucune carte ne pouvait gagner');
    for (const _ of avec('deviation')) {
      if (gagnant) { gagnant = this.voisin(gagnant, 1); notes.push(`Courant d'air : le pli file chez ${this.nom(gagnant)}`); }
    }
    if (gagnant && avec('annulation').length) { gagnant = null; notes.push('Extincteur : le pli est annulé'); }

    const dernier = this.ids.every((id) => m.mains[id].length === 0);
    const valeurPli = dernier && m.effets.dernierPliDouble ? 2 : 1;
    if (gagnant) {
      m.plis[gagnant] += valeurPli;
      const punir = (raison: string) => { m.malus.push({ joueur: gagnant!, raison }); notes.push(`${raison} : +1 Pili pour ${this.nom(gagnant!)}`); };
      for (const _ of avec('tiki')) punir('Tiki maudit');
      const p = m.effets.piege;
      const v = gagnante!.valeur;
      if ((p?.valeurs === 'dizaines' && DIZAINE(v)) || (p?.valeurs === 'finit_par_7' && v % 10 === 7)
        || (p?.valeurs === 'cinquante_et_plus' && v >= 50)) punir(`Pli piégé (${v})`);
      if (p?.pli === 'premier' && m.pliNumero === 1) punir('Entrée brûlante');
      if (p?.pli === 'dernier' && dernier) punir('Dessert flambé');
    }
    if (!dernier) {
      for (const j of avec('troc')) {
        [m.mains[j.joueur], m.mains[j.cible!]] = [m.mains[j.cible!], m.mains[j.joueur]];
        notes.push(`${this.nom(j.joueur)} et ${this.nom(j.cible!)} échangent leurs mains`);
      }
    }
    m.resultatPli = { gagnant, uidGagnante: gagnante?.carte.uid ?? null, notes, valeurPli };
    this.dire('pli', gagnant ? `${this.nom(gagnant)} remporte le pli${valeurPli > 1 ? ' double' : ''}` : 'Personne ne remporte ce pli');
    this.passerA('pli_fini');
  }

  /** Règle active pour désigner la carte gagnante du pli en cours. */
  private meilleure(candidates: CarteJouee[], inverse: boolean): CarteJouee | null {
    if (!candidates.length) return null;
    const g = this.manche.effets.gagnant;
    const basse = g?.regle === 'basse' || (g?.regle === 'alternance' && this.manche.pliNumero % 2 === 0);
    // Départage : à valeur égale, `egalite` dit si la première ou la dernière carte jouée l'emporte.
    const rang = this.config.egalite === 'premier' ? 1 : -1;
    const tri = (note: (v: number) => number) => candidates
      .map((c, i) => ({ c, i, n: note(c.valeur) * (inverse ? -1 : 1) }))
      .sort((a, b) => b.n - a.n || (a.i - b.i) * rang)
      .map((x) => x.c);
    if (g?.regle === 'milieu') {
      const croissant = [...candidates].sort((a, b) => a.valeur - b.valeur);
      return croissant[Math.floor((croissant.length - (inverse ? 0 : 1)) / 2)];
    }
    if (g?.regle === 'proche') return tri((v) => -Math.abs(v - (g.cible ?? 28)))[0];
    if (g?.regle === 'atout') return tri((v) => v + ((g.atout === 'pairs' ? v % 2 === 0 : DIZAINE(v)) ? 1000 : 0))[0];
    return tri((v) => (basse ? -v : v))[0];
  }

  private suiteDuPli() {
    const m = this.manche;
    if (this.ids.every((id) => m.mains[id].length === 0)) { this.finirManche(); return; }
    const x = m.effets.echange;
    if (x?.quoi === 'main' && (x.quand === 'chaque_pli' || (x.quand === 'apres_premier_pli' && m.pliNumero === 1))) {
      this.tournerMains(x.vers);
    }
    this.commencerPli(m.resultatPli?.gagnant ?? m.ordre[0]);
  }

  // ————————————————————————————————————————————— score

  private finirManche() {
    const m = this.manche;
    const regle = m.effets.score;
    const ecart = (id: string) => Math.abs(m.paris[id] - m.plis[id]);
    const lignes = this.joueurs.map((j): LigneScore => {
      const e = ecart(j.id);
      const details: LigneScore['details'] = [];
      const noter = (raison: string, pilis: number) => { if (pilis) details.push({ raison, pilis }); };
      const libelle = `Écart de ${e}`;
      if (regle === 'inverse') noter('Pari réussi (score inversé)', e === 0 ? 2 : 0);
      else if (regle === 'double') noter(`${libelle}, compté double`, e * 2);
      else if (regle === 'amnistie') noter('Pari raté (amnistie)', Math.min(e, 1));
      else if (regle === 'tolerance') noter(`${libelle} : ${e - 1} compté double`, e > 1 ? (e - 1) * 2 : 0);
      else noter(libelle, e);
      if (regle === 'ristourne' && e === 0) noter('Ristourne', -1);
      for (const x of m.malus) if (x.joueur === j.id) noter(x.raison, 1);
      return { joueur: j.id, pari: m.paris[j.id], plis: m.plis[j.id], details, total: 0, avant: j.pilis, apres: 0 };
    });
    if (regle === 'contagion') {
      const max = Math.max(...this.ids.map(ecart));
      if (max > 0) {
        for (const id of this.ids.filter((x) => ecart(x) === max)) {
          for (const v of new Set([this.voisin(id, 1), this.voisin(id, -1)])) {
            lignes.find((l) => l.joueur === v)!.details.push({ raison: `Contagion (${this.nom(id)})`, pilis: 1 });
          }
        }
      }
    }
    for (const l of lignes) {
      const brut = l.details.reduce((s, d) => s + d.pilis, 0);
      l.apres = Math.max(0, l.avant + brut);
      l.total = l.apres - l.avant;
      this.joueur(l.joueur).pilis = l.apres;
    }
    m.scores = lignes;
    m.derniereManche = this.joueurs.some((j) => j.pilis >= this.config.seuil)
      || (this.config.manchesMax > 0 && m.numero >= this.config.manchesMax);
    if (this.config.soireePimentee) this.tirerGage(lignes);
    this.dire('score', `Fin de la manche ${m.numero}`);
    this.passerA('manche_finie');
  }

  private tirerGage(lignes: LigneScore[]) {
    const max = Math.max(...lignes.map((l) => l.total));
    if (max < 1 || !this.catalogue.gages.length) return;
    const pires = lignes.filter((l) => l.total === max && !this.joueur(l.joueur).bot);
    if (!pires.length) return;
    if (!this.gages.length) this.gages = melanger(this.catalogue.gages, this.hasard);
    const { joueur } = pires[Math.floor(this.hasard() * pires.length)];
    this.manche.gage = { joueur, texte: this.gages.pop()!, statut: 'en_cours' };
  }

  // ————————————————————————————————————————————— interface publique

  /** Personnes dont on attend une action. */
  attendus(): string[] {
    const m = this.manche;
    switch (this.phase) {
      case 'saboteur': return [m.saboteur!];
      case 'mission': case 'manche_finie': return this.ids.filter((id) => !this.prets.has(id));
      case 'echange': return this.ids.filter((id) => !(id in m.echangeFait));
      case 'paris': {
        const reste = m.ordre.filter((id) => !m.ontParie.includes(id));
        return m.effets.pari?.simultane ? reste : reste.slice(0, 1);
      }
      case 'pli': {
        const reste = m.ordre.filter((id) => !m.joues.some((j) => j.joueur === id));
        return m.effets.jeu?.simultane ? reste : reste.slice(0, 1);
      }
      default: return [];
    }
  }

  /** Avance automatique : délai en ms avant d'appeler `avancer()`, ou null s'il faut attendre les joueurs. */
  minuterie(): number | null {
    if (this.phase === 'pli_fini') {
      return this.config.pausePli + (this.manche.resultatPli?.notes.length ? 1200 : 0);
    }
    if (this.phase === 'mission' && this.config.delaiMission > 0) return this.config.delaiMission * 1000;
    return null;
  }

  /** Passe à la suite sans attendre (minuterie écoulée ou bouton de l'hôte). */
  avancer() {
    if (this.phase === 'mission') this.distribuer();
    else if (this.phase === 'pli_fini') this.suiteDuPli();
    else if (this.phase === 'manche_finie') {
      if (this.manche.derniereManche) this.terminer();
      else this.demarrerManche(this.manche.numero + 1);
    }
  }

  private terminer() {
    const min = Math.min(...this.joueurs.map((j) => j.pilis));
    this.gagnants = this.joueurs.filter((j) => j.pilis === min).map((j) => j.id);
    this.dire('fin', `Victoire : ${this.gagnants.map((id) => this.nom(id)).join(' et ')} !`);
    this.passerA('partie_finie');
  }

  agir(id: string, action: Action, presents: ReadonlySet<string> = new Set(this.ids)) {
    this.joueur(id);
    const m = this.manche;
    if (action.type === 'gage') {
      if (m.gage?.joueur !== id || m.gage.statut !== 'en_cours') refuser('Pas de gage en cours pour toi.');
      m.gage!.statut = action.fait ? 'fait' : 'passe';
      this.etape++;
      return;
    }
    if (action.type === 'pret') {
      if (this.phase !== 'mission' && this.phase !== 'manche_finie') return;
      this.prets.add(id);
      if (this.ids.every((x) => this.prets.has(x) || !presents.has(x))) this.avancer();
      return;
    }
    if (!this.attendus().includes(id)) refuser("Ce n'est pas à toi de jouer.");
    if (action.type === 'saboter' && this.phase === 'saboteur') {
      const choix = m.choixSaboteur![action.index] ?? refuser('Mission inconnue.');
      this.ajouterMission(choix);
      m.choixSaboteur = null;
      this.fixerCartes();
      this.dire('mission', `${this.nom(id)} ajoute : ${choix.nom}`);
      this.passerA('mission');
    } else if (action.type === 'passer' && this.phase === 'echange') this.passer(id, action.uids);
    else if (action.type === 'parier' && this.phase === 'paris') this.parier(id, action.valeur);
    else if (action.type === 'preciser' && this.phase === 'pli' && m.enPrecision[id]) this.preciser(id, action.valeur, action.cible);
    else if (action.type === 'jouer' && this.phase === 'pli' && !m.enPrecision[id]) this.jouer(id, action.uid, action.valeur, action.cible);
    else refuser("Cette action n'est pas possible maintenant.");
  }

  // ————————————————————————————————————————————— vues masquées

  /** `spectateur` = null pour l'écran de table, qui ne doit rien voir de secret. */
  private peutVoir(carte: Carte, proprietaire: string, spectateur: string | null): boolean {
    const m = this.manche;
    const v = m.effets.vision;
    if (carte.mystere) return false;
    if (v === 'ouverte') return true;
    if (spectateur === null) return false;
    const aParie = m.ontParie.includes(spectateur);
    if (spectateur === proprietaire) {
      if (v === 'front' || v === 'aveugle') return false;
      if (v === 'front_avant_pari' || v === 'aveugle_pari') return aParie;
      return true;
    }
    if (v === 'front') return true;
    if (v === 'front_avant_pari') return !m.parisTermines;
    return false;
  }

  private masquer(carte: Carte, proprietaire: string, spectateur: string | null): CarteVue {
    if (!this.peutVoir(carte, proprietaire, spectateur)) return { uid: carte.uid, type: 'cachee' };
    return { ...carte };
  }

  private regleGagnant(): string {
    const g = this.manche.effets.gagnant;
    switch (g?.regle) {
      case 'basse': return 'La plus basse gagne';
      case 'milieu': return 'La carte du milieu gagne';
      case 'proche': return `La plus proche de ${g.cible} gagne`;
      case 'alternance': return Math.max(1, this.manche.pliNumero) % 2 ? 'Ce pli : la plus haute gagne' : 'Ce pli : la plus basse gagne';
      case 'atout': return g.atout === 'pairs' ? 'Les paires battent les impaires' : 'Les dizaines battent tout';
      default: return 'La plus haute gagne';
    }
  }

  vue(spectateur: string | null): VuePartie {
    const m = this.manche;
    const attendus = new Set(this.attendus());
    const paris = m.effets.pari;
    const revelerParis = m.scores !== null || (!paris?.caches && (!paris?.simultane || m.parisTermines));
    const distribuee = this.phase !== 'mission' && this.phase !== 'saboteur';

    const joueurs = this.joueurs.map((j): JoueurVue => {
      const main = m.mains[j.id];
      // Ses propres paris restent visibles, même quand ils sont secrets pour les autres.
      const parieur = paris?.pourVoisin ? this.voisin(j.id, -1) : j.id;
      const voitPari = revelerParis || parieur === spectateur || (j.id === spectateur && m.parisTermines);
      const visibles = main.map((c) => this.masquer(c, j.id, spectateur));
      return {
        id: j.id, nom: j.nom, avatar: j.avatar, bot: j.bot, connecte: true, relais: false, pilis: j.pilis,
        pari: voitPari && j.id in m.paris ? m.paris[j.id] : null,
        aParie: m.ontParie.includes(j.id),
        plis: m.plis[j.id],
        nbCartes: main.length,
        cartesVisibles: j.id !== spectateur && visibles.some((c) => c.type !== 'cachee')
          // Les cartes masquées d'autrui n'ont pas d'identifiant : impossible de les suivre à la trace.
          ? visibles.map((c, i) => (c.type === 'cachee' ? { uid: `?${i}`, type: 'cachee' as const } : c)) : null,
        attendu: attendus.has(j.id),
        pret: this.prets.has(j.id),
      };
    });

    const joues = m.joues.map((j): CarteJoueeVue => {
      const cachee = this.phase === 'pli' && !!m.effets.jeu?.simultane && j.joueur !== spectateur;
      if (cachee) return { joueur: j.joueur, carte: { uid: `?${j.joueur}`, type: 'cachee' }, valeur: null, cible: null };
      const { mystere: _, ...carte } = j.carte;
      return { joueur: j.joueur, carte: carte as Carte, valeur: j.valeur, cible: j.cible };
    });

    const manche: MancheVue = {
      numero: m.numero, donneur: m.donneur, saboteur: m.saboteur, choixSaboteur: m.choixSaboteur, missions: m.missions,
      nbCartes: m.nbCartes, totalPlis: this.totalPlis, pliNumero: m.pliNumero, ordre: m.ordre,
      meneur: this.phase === 'pli' || this.phase === 'pli_fini' ? m.ordre[0] : null, joues,
      resultatPli: m.resultatPli, scores: m.scores, gage: m.gage, derniereManche: m.derniereManche,
      totalParis: revelerParis && m.ontParie.length ? Object.values(m.paris).reduce((a, b) => a + b, 0) : null,
      regleGagnant: this.regleGagnant(),
    };

    let moi: MoiVue | null = null;
    if (spectateur && this.ids.includes(spectateur)) {
      const parie = this.phase === 'paris' && attendus.has(spectateur) ? this.analyserParis(spectateur) : null;
      const x = m.effets.echange;
      const passe = this.phase === 'echange' && attendus.has(spectateur);
      const attente = m.enPrecision[spectateur];
      moi = {
        id: spectateur,
        main: distribuee ? m.mains[spectateur].map((c) => this.masquer(c, spectateur, spectateur)) : [],
        ordreFige: m.effets.jeu?.obligation === 'extremites',
        jouables: this.phase === 'pli' && attendus.has(spectateur) && !attente ? this.jouables(spectateur) : null,
        parisPossibles: parie?.possibles ?? null,
        parisBloques: parie?.bloques ?? [],
        pariPour: paris?.pourVoisin ? this.voisin(spectateur, 1) : null,
        nbAPasser: passe ? this.nbAPasser : 0,
        passerA: passe ? this.voisin(spectateur, x!.vers === 'droite' ? -1 : 1) : null,
        precision: attente ? this.besoinPrecision(spectateur, attente) : null,
      };
    }
    return {
      phase: this.phase, config: this.config, joueurs, manche, moi, gagnants: this.gagnants,
      evenements: this.evenements, speciales: this.catalogue.speciales,
    };
  }
}
