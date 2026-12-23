import { spawn } from 'node:child_process';

// Interface avec rechargement à chaud sur le port 5173, reliée au serveur de jeu sur le port 3000.
const lancer = (args) => spawn(process.execPath, args, { stdio: 'inherit' });
const enfants = [
  lancer(['--watch', '--experimental-strip-types', 'serveur/index.ts', '--sans-navigateur']),
  lancer(['node_modules/vite/bin/vite.js', '--host']),
];
const arreter = () => { enfants.forEach((e) => e.kill()); process.exit(); };
process.on('SIGINT', arreter);
process.on('SIGTERM', arreter);
