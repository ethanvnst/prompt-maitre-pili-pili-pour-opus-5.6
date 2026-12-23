import assert from 'node:assert/strict';
import { test } from 'node:test';
import { derouler, simulerMode } from './simulateur.ts';
import { catalogue } from './outils.ts';

test('parties complètes en mode classique, de 2 à 8 joueurs', () => simulerMode('classique'));

test('missions maison ajoutées au Classique', () => {
  const vues = new Set<string>();
  for (let g = 0; g < 60; g++) derouler('classique', 2 + (g % 7), g, { missionsMaison: true, cumul: 'saboteur' }).vues.forEach((v) => vues.add(v));
  assert.ok(catalogue.missions.filter((m) => m.boite === 'maison').every((m) => vues.has(m.id)));
});
