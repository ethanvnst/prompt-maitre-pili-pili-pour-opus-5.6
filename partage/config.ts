import type { Config, Mode } from './types.ts';

export function configParDefaut(mode: Mode): Config {
  return {
    mode,
    seuil: mode === 'classique' ? 7 : 8,
    manchesMax: 0,
    sommeInterdite: true,
    egalite: 'premier',
    cumul: mode === 'classique' ? 'jamais' : 'saboteur',
    missionsMaison: mode === 'fusion',
    missionsExclues: [],
    valeursRetirees: [13, 25, 39, 52],
    soireePimentee: false,
    delaiMission: 15,
    pausePli: 3000,
  };
}

const entier = (v: unknown, min: number, max: number, defaut: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut;
};

const parmi = <T extends string>(v: unknown, choix: readonly T[], defaut: T): T =>
  choix.includes(v as T) ? (v as T) : defaut;

/** Applique une modification venue du panneau Hôte sans jamais laisser passer une valeur invalide. */
export function fusionnerConfig(actuelle: Config, modif: unknown): Config {
  const m = (modif && typeof modif === 'object' ? modif : {}) as Partial<Config>;
  const mode = parmi(m.mode, ['classique', 'extra', 'fusion'] as const, actuelle.mode);
  // Changer de mode remet les réglages de règles du mode choisi, mais garde les préférences de confort.
  const base: Config = mode === actuelle.mode ? actuelle : {
    ...configParDefaut(mode),
    manchesMax: actuelle.manchesMax,
    soireePimentee: actuelle.soireePimentee,
    missionsExclues: actuelle.missionsExclues,
    delaiMission: actuelle.delaiMission,
    pausePli: actuelle.pausePli,
  };
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  return {
    mode,
    seuil: m.seuil === undefined ? base.seuil : entier(m.seuil, 1, 30, base.seuil),
    manchesMax: m.manchesMax === undefined ? base.manchesMax : entier(m.manchesMax, 0, 50, base.manchesMax),
    sommeInterdite: bool(m.sommeInterdite, base.sommeInterdite),
    egalite: parmi(m.egalite, ['premier', 'dernier'] as const, base.egalite),
    cumul: parmi(m.cumul, ['saboteur', 'auto', 'jamais'] as const, base.cumul),
    missionsMaison: bool(m.missionsMaison, base.missionsMaison),
    missionsExclues: Array.isArray(m.missionsExclues)
      ? m.missionsExclues.filter((x) => typeof x === 'string').slice(0, 200)
      : base.missionsExclues,
    valeursRetirees: Array.isArray(m.valeursRetirees)
      ? [...new Set(m.valeursRetirees.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 55))].slice(0, 10)
      : base.valeursRetirees,
    soireePimentee: bool(m.soireePimentee, base.soireePimentee),
    delaiMission: m.delaiMission === undefined ? base.delaiMission : entier(m.delaiMission, 0, 60, base.delaiMission),
    pausePli: m.pausePli === undefined ? base.pausePli : entier(m.pausePli, 500, 10000, base.pausePli),
  };
}
