import { build } from 'esbuild';

// Un seul fichier, dépendances comprises : le jeu se lance sans « npm install ».
await build({
  entryPoints: ['serveur/index.ts'],
  outfile: 'dist/serveur.cjs',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['bufferutil', 'utf-8-validate'],
  legalComments: 'none',
  logLevel: 'warning',
});
console.log('Serveur construit : dist/serveur.cjs');
