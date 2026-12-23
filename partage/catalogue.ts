import type { Catalogue, MissionDef, SpecialeDef } from './types.ts';

const CLES_EFFETS = ['vision', 'pari', 'echange', 'jeu', 'gagnant', 'score', 'piege', 'dernierPliDouble'];
const EFFETS_SPECIAUX = ['double', 'tiki', 'inversion', 'baillon', 'troc', 'deviation', 'annulation'];
const SOURCES = ['officiel_verifie', 'reconstitue', 'original_inedit'];

/** Vérifie les fichiers JSON (modifiables à la main) et dit précisément ce qui cloche. */
export function validerCatalogue(missions: unknown, speciales: unknown, gages: unknown): Catalogue {
  const erreurs: string[] = [];
  const texte = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
  const vus = new Set<string>();

  if (!Array.isArray(missions)) throw new Error('missions.json doit contenir une liste [ … ].');
  missions.forEach((m: MissionDef, i) => {
    const ou = `missions.json, entrée ${i + 1} (${m?.id ?? 'sans id'})`;
    if (!m || !texte(m.id) || !texte(m.nom) || !texte(m.texte)) { erreurs.push(`${ou} : id, nom et texte sont obligatoires.`); return; }
    if (vus.has(m.id)) erreurs.push(`${ou} : cet id existe déjà.`);
    vus.add(m.id);
    if (!['classique', 'extra', 'maison'].includes(m.boite)) erreurs.push(`${ou} : boite doit valoir classique, extra ou maison.`);
    if (!SOURCES.includes(m.source)) erreurs.push(`${ou} : source doit valoir ${SOURCES.join(', ')}.`);
    if (!Array.isArray(m.variantes) || !m.variantes.length || !m.variantes.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)) {
      erreurs.push(`${ou} : variantes doit lister des nombres de cartes entre 1 et 7.`);
    }
    if (!m.effets || typeof m.effets !== 'object') erreurs.push(`${ou} : effets manquant (mets {} pour aucun effet).`);
    else for (const cle of Object.keys(m.effets)) if (!CLES_EFFETS.includes(cle)) erreurs.push(`${ou} : effet inconnu « ${cle} ».`);
  });
  for (const b of ['classique', 'extra', 'maison']) {
    if (!missions.some((m: MissionDef) => m?.boite === b)) erreurs.push(`missions.json : il faut au moins une mission « ${b} ».`);
  }

  if (!Array.isArray(speciales)) throw new Error('speciales.json doit contenir une liste [ … ].');
  speciales.forEach((s: SpecialeDef, i) => {
    const ou = `speciales.json, entrée ${i + 1} (${s?.id ?? 'sans id'})`;
    if (!s || !texte(s.id) || !texte(s.nom) || !texte(s.texte)) erreurs.push(`${ou} : id, nom et texte sont obligatoires.`);
    else if (!EFFETS_SPECIAUX.includes(s.effet)) erreurs.push(`${ou} : effet inconnu « ${s.effet} ».`);
    else if (s.effet === 'double' && !(Array.isArray(s.valeurs) && s.valeurs.length >= 2)) erreurs.push(`${ou} : valeurs doit lister au moins 2 nombres.`);
  });

  if (!Array.isArray(gages) || !gages.every(texte)) erreurs.push('gages.json doit contenir une liste de phrases.');
  if (erreurs.length) throw new Error(erreurs.join('\n'));
  return { missions: missions as MissionDef[], speciales: speciales as SpecialeDef[], gages: gages as string[] };
}
