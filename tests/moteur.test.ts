import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compatibles, composerPaquet, composerPioche } from '../partage/moteur.ts';
import { configParDefaut, fusionnerConfig } from '../partage/config.ts';
import { catalogue, jouerPli, parier, partieFigee } from './outils.ts';

const mission = (id: string) => catalogue.missions.find((m) => m.id === id)!;

test('contenu des boîtes conforme au dossier', () => {
  const taille = (mode: 'classique' | 'extra' | 'fusion') => composerPaquet(configParDefaut(mode), catalogue.speciales).length;
  assert.equal(taille('classique'), 56);
  assert.equal(taille('extra'), 58);
  assert.equal(composerPioche(configParDefaut('classique'), catalogue.missions).length, 40);
  assert.equal(composerPioche(configParDefaut('extra'), catalogue.missions).length, 28);
  assert.equal(composerPioche(configParDefaut('fusion'), catalogue.missions).length, 84);
  assert.equal(catalogue.missions.filter((m) => m.source === 'original_inedit').length, 16);
});

test('pli simple : la plus haute gagne, le gagnant mène, 1 Pili par pli d’écart', () => {
  const p = partieFigee(['sans-piment'], { A: [10, 50], B: [20, 5], C: [30, 40] });
  assert.deepEqual(p.attendus(), ['B']);
  parier(p, { B: 0, C: 1, A: 0 }); // total 1 ≠ 2
  jouerPli(p, [['B0'], ['C0'], ['A0']]);
  assert.equal(p.manche.resultatPli!.gagnant, 'C');
  p.avancer();
  assert.deepEqual(p.attendus(), ['C']);
  jouerPli(p, [['C1'], ['A1'], ['B1']]);
  p.avancer();
  assert.equal(p.phase, 'manche_finie');
  assert.deepEqual(p.manche.scores!.map((s) => s.total), [1, 0, 0]);
});

test('exemple du livret : pari 1, 3 plis remportés → 2 Pilis', () => {
  const p = partieFigee(['sans-piment'], { A: [50, 51, 52], B: [1, 2, 3] });
  parier(p, { B: 0, A: 1 });
  jouerPli(p, [['B0'], ['A0']]); p.avancer();
  jouerPli(p, [['A1'], ['B1']]); p.avancer();
  jouerPli(p, [['A2'], ['B2']]); p.avancer();
  assert.equal(p.manche.scores!.find((s) => s.joueur === 'A')!.total, 2);
});

test('le dernier à parier ne peut pas égaliser le total', () => {
  const p = partieFigee(['sans-piment'], { A: [1, 2, 3], B: [4, 5, 6], C: [7, 8, 9] });
  p.agir('B', { type: 'parier', valeur: 1 });
  p.agir('C', { type: 'parier', valeur: 1 });
  assert.deepEqual(p.vue('A').moi!.parisPossibles, [0, 2, 3]);
  assert.throws(() => p.agir('A', { type: 'parier', valeur: 1 }), /interdit/);
  const libre = partieFigee(['sans-piment'], { A: [1, 2], B: [4, 5] }, { sommeInterdite: false });
  libre.agir('B', { type: 'parier', valeur: 1 });
  assert.deepEqual(libre.vue('A').moi!.parisPossibles, [0, 1, 2]);
});

test('interdictions de paris : jamais zéro option', () => {
  const p = partieFigee(['gourmands'], { A: [1, 2], B: [4, 5] });
  p.agir('B', { type: 'parier', valeur: 2 });
  assert.deepEqual(p.vue('A').moi!.parisPossibles, [2]);
});

test('on ne joue ni hors tour, ni une carte absente', () => {
  const p = partieFigee(['sans-piment'], { A: [1, 2], B: [3, 4] });
  assert.throws(() => p.agir('A', { type: 'parier', valeur: 0 }), /pas à toi/);
  parier(p, { B: 0, A: 1 });
  assert.throws(() => p.agir('A', { type: 'jouer', uid: 'A0' }), /pas à toi/);
  assert.throws(() => p.agir('B', { type: 'jouer', uid: 'A0' }), /pas dans ta main/);
});

test('Joker : valeur annoncée de 0 à 56, demandée si absente', () => {
  const p = partieFigee(['sans-piment'], { A: [55, 1], B: ['joker', 2] });
  parier(p, { B: 1, A: 0 });
  p.agir('B', { type: 'jouer', uid: 'B0' });
  assert.equal(p.vue('B').moi!.precision!.genre, 'joker');
  assert.equal(p.vue('A').manche!.joues.length, 0);
  assert.throws(() => p.agir('B', { type: 'preciser', valeur: 57 }), /0 à 56/);
  p.agir('B', { type: 'preciser', valeur: 56 });
  p.agir('A', { type: 'jouer', uid: 'A0' });
  assert.equal(p.manche.resultatPli!.gagnant, 'B');
});

test('égalité de valeur : réglage premier / dernier', () => {
  for (const [egalite, attendu] of [['premier', 'B'], ['dernier', 'A']] as const) {
    const p = partieFigee(['sans-piment'], { A: ['joker'], B: [30] }, { egalite });
    parier(p, { B: 0, A: 0 });
    jouerPli(p, [['B0'], ['A0', { valeur: 30 }]]);
    assert.equal(p.manche.resultatPli!.gagnant, attendu);
  }
});

const gagnantAvec = (id: string, B: number, C: number, A: number, D?: number) => {
  const mains: Record<string, number[]> = { A: [A], B: [B], C: [C] };
  if (D !== undefined) mains.D = [D];
  const p = partieFigee([id], mains, { sommeInterdite: false });
  parier(p, { A: 0, B: 0, C: 0, D: 0 });
  jouerPli(p, p.manche.ordre.map((j) => [`${j}0`]));
  return p.manche.resultatPli!.gagnant;
};
test('règles de victoire des missions', () => {
  assert.equal(gagnantAvec('monde-envers', 3, 20, 50), 'B');
  assert.equal(gagnantAvec('juste-milieu', 3, 20, 50), 'C');
  assert.equal(gagnantAvec('juste-milieu', 3, 20, 50, 30), 'C');
  assert.equal(gagnantAvec('cible-28', 3, 31, 50), 'C');
  assert.equal(gagnantAvec('dizaines-royales', 10, 54, 55), 'B');
  assert.equal(gagnantAvec('pairs-au-pouvoir', 2, 53, 55), 'B');
});

test('Montagnes russes : la règle alterne', () => {
  const p = partieFigee(['montagnes-russes'], { A: [10, 11], B: [20, 21] }, { sommeInterdite: false });
  parier(p, { B: 1, A: 1 });
  jouerPli(p, [['B0'], ['A0']]);
  assert.equal(p.manche.resultatPli!.gagnant, 'B');
  p.avancer();
  jouerPli(p, [['B1'], ['A1']]);
  assert.equal(p.manche.resultatPli!.gagnant, 'A');
});

test('obligations : tout ou rien, droite ou gauche', () => {
  const p = partieFigee(['tout-ou-rien'], { A: [1, 2, 3], B: [30, 10, 20] });
  parier(p, { B: 0, A: 0 });
  assert.deepEqual(p.jouables('B'), ['B0', 'B1']);
  const q = partieFigee(['droite-ou-gauche'], { A: [1, 2, 3], B: [30, 10, 20] });
  parier(q, { B: 0, A: 0 });
  assert.deepEqual(q.jouables('B'), ['B0', 'B2']);
  assert.throws(() => q.agir('B', { type: 'jouer', uid: 'B1' }), /interdit/);
});

test('échanges : cartes à gauche, mains à droite, mains au hasard sans retour', () => {
  const p = partieFigee(['petit-cadeau'], { A: [1, 2], B: [3, 4], C: [5, 6] });
  parier(p, { B: 0, C: 0, A: 0 });
  assert.equal(p.phase, 'echange');
  for (const id of ['A', 'B', 'C']) p.agir(id, { type: 'passer', uids: [`${id}0`] });
  assert.deepEqual(p.manche.mains.B.map((c) => c.uid), ['B1', 'A0']);
  assert.equal(p.phase, 'pli');

  const q = partieFigee(['demenagement'], { A: [1, 2], B: [3, 4], C: [5, 6] });
  parier(q, { B: 0, C: 0, A: 0 });
  assert.deepEqual(q.manche.mains.A.map((c) => c.uid), ['B0', 'B1']);

  const r = partieFigee(['valise-melangee'], { A: [1, 2], B: [3, 4], C: [5, 6] });
  parier(r, { B: 0, C: 0, A: 0 });
  for (const id of ['A', 'B', 'C']) assert.notEqual(r.manche.mains[id][0].uid[0], id);
});

test('pièges et scores spéciaux', () => {
  const score = (id: string, paris: { A: number; B: number }, a: number[], b: number[]) => {
    const p = partieFigee([id], { A: a, B: b }, { sommeInterdite: false });
    parier(p, paris);
    while (p.phase !== 'manche_finie') {
      if (p.phase === 'pli_fini') { p.avancer(); continue; }
      const j = p.attendus()[0];
      p.agir(j, { type: 'jouer', uid: p.manche.mains[j][0].uid });
    }
    return Object.fromEntries(p.manche.scores!.map((s) => [s.joueur, s.total]));
  };
  assert.deepEqual(score('dizaines-piegees', { A: 1, B: 0 }, [40], [3]), { A: 1, B: 0 });
  assert.deepEqual(score('sept-piege', { A: 1, B: 0 }, [47], [3]), { A: 1, B: 0 });
  assert.deepEqual(score('pari-maudit', { A: 1, B: 1 }, [40], [3]), { A: 2, B: 0 });
  assert.deepEqual(score('double-peine', { A: 0, B: 0 }, [40, 41], [3, 4]), { A: 4, B: 0 });
  assert.deepEqual(score('amnistie', { A: 0, B: 0 }, [40, 41], [3, 4]), { A: 1, B: 0 });
  assert.deepEqual(score('a-un-poil-pres', { A: 0, B: 1 }, [40, 41], [3, 4]), { A: 2, B: 0 });
  assert.deepEqual(score('contagion', { A: 0, B: 0 }, [40, 41], [3, 4]), { A: 2, B: 1 });
  assert.deepEqual(score('ristourne', { A: 2, B: 0 }, [40, 41], [3, 4]), { A: 0, B: 0 }, 'jamais sous zéro');
  assert.deepEqual(score('premier-sang', { A: 2, B: 0 }, [40, 41], [3, 4]), { A: 1, B: 0 });
  assert.deepEqual(score('dernier-pli-double', { A: 3, B: 0 }, [40, 41], [3, 4]), { A: 0, B: 0 });
});

test('Le parrain : on parie pour la personne à sa gauche', () => {
  const p = partieFigee(['le-parrain'], { A: [1], B: [2], C: [3] }, { sommeInterdite: false });
  p.agir('B', { type: 'parier', valeur: 1 });
  assert.equal(p.manche.paris.C, 1);
  assert.equal(p.vue('B').moi!.pariPour, 'C');
});

const special = (B: string | number, C: string | number, A: string | number, options: Record<string, { valeur?: number; cible?: string }> = {}) => {
  const p = partieFigee(['petit-detail'], { A: [A, 1], B: [B, 2], C: [C, 3] }, { sommeInterdite: false }, 'extra');
  p.manche.effets = {}; // règle de base, pour isoler l'effet de la spéciale
  parier(p, { A: 0, B: 0, C: 0 });
  jouerPli(p, [['B0', options.B], ['C0', options.C], ['A0', options.A]]);
  return p;
};
test('cartes spéciales', () => {
  assert.equal(special('double-valeur', 40, 30, { B: { valeur: 52 } }).manche.resultatPli!.gagnant, 'B');
  assert.equal(special('double-valeur', 40, 30, { B: { valeur: 25 } }).manche.resultatPli!.gagnant, 'C');
  const tiki = special('tiki-maudit', 40, 30);
  assert.equal(tiki.manche.resultatPli!.gagnant, 'C');
  assert.deepEqual(tiki.manche.malus, [{ joueur: 'C', raison: 'Tiki maudit' }]);
  assert.equal(special('volte-face', 40, 30).manche.resultatPli!.gagnant, 'A');
  assert.equal(special('baillon', 40, 30, { B: { cible: 'C' } }).manche.resultatPli!.gagnant, 'A');
  assert.equal(special('courant-dair', 40, 30).manche.resultatPli!.gagnant, 'A');
  const ext = special('extincteur', 40, 30);
  assert.equal(ext.manche.resultatPli!.gagnant, null);
  ext.avancer();
  assert.deepEqual(ext.attendus(), ['B'], 'pli annulé : la même personne relance');
  const troc = special('troc-force', 40, 30, { B: { cible: 'A' } });
  assert.deepEqual(troc.manche.mains.B.map((c) => c.uid), ['A1']);
  const rien = special('tiki-maudit', 'volte-face', 'extincteur');
  assert.equal(rien.manche.resultatPli!.gagnant, null);
});

test('à deux, la cible est automatique', () => {
  const p = partieFigee(['sans-piment'], { A: [50], B: ['baillon'] }, { sommeInterdite: false });
  parier(p, { A: 0, B: 0 });
  jouerPli(p, [['B0'], ['A0']]);
  assert.equal(p.manche.resultatPli!.gagnant, null);
});

test('fin de partie : seuil atteint, le plus petit total gagne, ex æquo partagé', () => {
  const p = partieFigee(['sans-piment'], { A: [50], B: [1], C: [2] }, { seuil: 1, sommeInterdite: false });
  parier(p, { A: 0, B: 0, C: 0 });
  jouerPli(p, [['B0'], ['C0'], ['A0']]);
  p.avancer();
  assert.equal(p.manche.derniereManche, true);
  p.avancer();
  assert.equal(p.phase, 'partie_finie');
  assert.deepEqual(p.gagnants, ['B', 'C']);
});

test('cumul : pas deux missions sur le même aspect du jeu', () => {
  assert.equal(compatibles(mission('monde-envers'), mission('petit-detail')), false);
  assert.equal(compatibles(mission('triplette'), mission('tout-ou-rien')), false);
  assert.equal(compatibles(mission('triplette'), mission('duo-de-cartes')), false);
  assert.equal(compatibles(mission('triplette'), mission('double-peine')), true);
});

test('réglages : les valeurs farfelues sont bornées', () => {
  const c = fusionnerConfig(configParDefaut('classique'), { seuil: 9999, pausePli: 'x', mode: 'pirate', valeursRetirees: [0, 5, 5, 99] });
  assert.equal(c.seuil, 30);
  assert.equal(c.pausePli, 3000);
  assert.equal(c.mode, 'classique');
  assert.deepEqual(c.valeursRetirees, [5]);
  assert.equal(fusionnerConfig(c, { mode: 'extra' }).seuil, 8);
});
