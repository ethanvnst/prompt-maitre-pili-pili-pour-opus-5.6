export type Mode = 'classique' | 'extra' | 'fusion';
export type Source = 'officiel_verifie' | 'reconstitue' | 'original_inedit';
export type Boite = 'classique' | 'extra' | 'maison';

/** Chaque clé est un « emplacement » : deux missions qui utilisent la même clé ne se cumulent pas. */
export interface Effets {
  vision?: 'front_avant_pari' | 'front' | 'aveugle_pari' | 'aveugle' | 'mystere' | 'ouverte';
  pari?: {
    interdits?: number[];
    simultane?: boolean;
    caches?: boolean;
    pourVoisin?: boolean;
    differentDuPrecedent?: boolean;
  };
  echange?: {
    quand: 'avant_pari' | 'apres_pari' | 'apres_premier_pli' | 'chaque_pli';
    quoi: 'cartes' | 'main';
    nombre?: number;
    vers: 'gauche' | 'droite' | 'hasard';
  };
  jeu?: { obligation?: 'haute_ou_basse' | 'extremites'; simultane?: boolean };
  gagnant?: {
    regle: 'basse' | 'milieu' | 'proche' | 'alternance' | 'atout';
    cible?: number;
    atout?: 'pairs' | 'dizaines';
  };
  score?: 'inverse' | 'double' | 'amnistie' | 'tolerance' | 'ristourne' | 'contagion';
  piege?: {
    valeurs?: 'dizaines' | 'finit_par_7' | 'cinquante_et_plus';
    pli?: 'premier' | 'dernier';
  };
  dernierPliDouble?: boolean;
}

export interface MissionDef {
  id: string;
  boite: Boite;
  source: Source;
  nom: string;
  texte: string;
  icone: string;
  /** Une entrée par exemplaire dans la pioche ; la valeur est le nombre de cartes distribuées. */
  variantes: number[];
  imposeCartes?: boolean;
  effets: Effets;
}

export interface Mission extends Omit<MissionDef, 'variantes'> {
  cartes: number;
}

export type EffetSpecial =
  | 'double' | 'tiki' | 'inversion' | 'baillon' | 'troc' | 'deviation' | 'annulation';

export interface SpecialeDef {
  id: string;
  source: Source;
  nom: string;
  texte: string;
  effet: EffetSpecial;
  valeurs?: number[];
}

export interface Catalogue {
  missions: MissionDef[];
  speciales: SpecialeDef[];
  gages: string[];
}

export interface Config {
  mode: Mode;
  /** La partie s'arrête dès que quelqu'un atteint ce nombre de Pilis. */
  seuil: number;
  /** 0 = pas de limite. */
  manchesMax: number;
  /** La dernière personne à parier ne peut pas rendre le total égal au nombre de plis. */
  sommeInterdite: boolean;
  egalite: 'premier' | 'dernier';
  cumul: 'saboteur' | 'auto' | 'jamais';
  missionsMaison: boolean;
  missionsExclues: string[];
  /** Numéros absents du paquet Extra Spicy. */
  valeursRetirees: number[];
  soireePimentee: boolean;
  /** Secondes avant de quitter l'écran Mission ; 0 = attendre tout le monde. */
  delaiMission: number;
  /** Millisecondes d'affichage du résultat d'un pli. */
  pausePli: number;
}

export type Carte =
  | { uid: string; type: 'nombre'; valeur: number; mystere?: boolean }
  | { uid: string; type: 'joker'; mystere?: boolean }
  | { uid: string; type: 'speciale'; speciale: string; mystere?: boolean };

export type CarteVue = Carte | { uid: string; type: 'cachee' };

export type Phase =
  | 'lobby' | 'saboteur' | 'mission' | 'echange' | 'paris' | 'pli' | 'pli_fini'
  | 'manche_finie' | 'partie_finie';

export interface JoueurInit {
  id: string;
  nom: string;
  avatar: number;
  bot: boolean;
}

export type Action =
  | { type: 'pret' }
  | { type: 'saboter'; index: number }
  | { type: 'passer'; uids: string[] }
  | { type: 'parier'; valeur: number }
  | { type: 'jouer'; uid: string; valeur?: number; cible?: string }
  | { type: 'preciser'; valeur?: number; cible?: string }
  | { type: 'gage'; fait: boolean };

export interface CarteJoueeVue {
  joueur: string;
  carte: CarteVue;
  /** Valeur retenue pour comparer (Joker annoncé, Double valeur choisie). */
  valeur: number | null;
  cible: string | null;
}

export interface LigneScore {
  joueur: string;
  pari: number;
  plis: number;
  details: { raison: string; pilis: number }[];
  total: number;
  avant: number;
  apres: number;
}

export interface JoueurVue {
  id: string;
  nom: string;
  avatar: number;
  bot: boolean;
  connecte: boolean;
  relais: boolean;
  pilis: number;
  pari: number | null;
  aParie: boolean;
  plis: number;
  nbCartes: number;
  /** Cartes de cette personne que le destinataire de la vue a le droit de voir. */
  cartesVisibles: CarteVue[] | null;
  attendu: boolean;
  pret: boolean;
}

export type TypeEvenement =
  | 'mission' | 'distribution' | 'pari' | 'paris_reveles' | 'carte' | 'pli' | 'echange'
  | 'special' | 'score' | 'fin' | 'info';

export interface Evenement {
  id: number;
  type: TypeEvenement;
  texte: string;
}

export interface Precision {
  carte: Carte;
  genre: 'joker' | 'double' | 'cible';
  valeurs?: number[];
}

export interface MancheVue {
  numero: number;
  donneur: string;
  saboteur: string | null;
  choixSaboteur: Mission[] | null;
  missions: Mission[];
  nbCartes: number;
  totalPlis: number;
  pliNumero: number;
  ordre: string[];
  meneur: string | null;
  joues: CarteJoueeVue[];
  resultatPli: { gagnant: string | null; uidGagnante: string | null; notes: string[]; valeurPli: number } | null;
  scores: LigneScore[] | null;
  gage: { joueur: string; texte: string; statut: 'en_cours' | 'fait' | 'passe' } | null;
  derniereManche: boolean;
  totalParis: number | null;
  regleGagnant: string;
}

export interface MoiVue {
  id: string;
  main: CarteVue[];
  ordreFige: boolean;
  jouables: string[] | null;
  parisPossibles: number[] | null;
  parisBloques: { valeur: number; raison: string }[];
  pariPour: string | null;
  nbAPasser: number;
  passerA: string | null;
  precision: Precision | null;
}

export interface VuePartie {
  phase: Phase;
  config: Config;
  joueurs: JoueurVue[];
  manche: MancheVue | null;
  moi: MoiVue | null;
  gagnants: string[];
  evenements: Evenement[];
  speciales: SpecialeDef[];
}

export interface Adresse {
  ip: string;
  nom: string;
  url: string;
  qr: string;
}

/** Message complet envoyé à chaque écran. */
export interface VueSalon extends VuePartie {
  monId: string | null;
  hote: string | null;
  jeSuisHote: boolean;
  spectateurs: { id: string; nom: string; avatar: number }[];
  jeSuisSpectateur: boolean;
  adresses: Adresse[];
  /** Temps restant avant la suite automatique, pour la barre de décompte. */
  resteMs: number | null;
  missionsCatalogue: { id: string; nom: string; boite: Boite; source: Source; texte: string; exemplaires: number }[];
}
