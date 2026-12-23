import { test } from 'node:test';
import { simulerMode } from './simulateur.ts';

test('parties complètes en mode extra, de 2 à 8 joueurs', () => simulerMode('extra'));
