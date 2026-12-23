/**
 * Fabrique un exécutable autonome (Node.js SEA) : aucun Node à installer sur le PC.
 *   npm run exe            → pour la machine actuelle
 *   npm run exe -- win     → PiliPili.exe pour Windows 64 bits, même depuis Mac ou Linux
 * L'exécutable n'est pas signé : Windows SmartScreen affichera un avertissement au premier lancement.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { inject } from 'postject';

const cible = process.argv[2] === 'win' ? 'win32' : process.platform;
const sortie = 'dist-exe';
mkdirSync(sortie, { recursive: true });

const fichiers = [];
const parcourir = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? parcourir(p) : fichiers.push(p); });
parcourir('dist/public');
const site = fichiers.map((p) => [relative('dist/public', p).split(sep).join('/'), p]);
writeFileSync(`${sortie}/liste.json`, JSON.stringify(site.map(([nom]) => nom)));
const donnees = ['missions.json', 'speciales.json', 'gages.json'];
writeFileSync(`${sortie}/sea.json`, JSON.stringify({
  main: 'dist/serveur.cjs', output: `${sortie}/jeu.blob`, disableExperimentalSEAWarning: true,
  assets: {
    'liste.json': `${sortie}/liste.json`,
    ...Object.fromEntries(site.map(([nom, p]) => [`public/${nom}`, p])),
    ...Object.fromEntries(donnees.map((f) => [`donnees/${f}`, `donnees/${f}`])),
  },
}));
execFileSync(process.execPath, ['--experimental-sea-config', `${sortie}/sea.json`], { stdio: 'inherit' });

const exe = `${sortie}/${cible === 'win32' ? 'PiliPili.exe' : 'PiliPili'}`;
if (cible === process.platform) copyFileSync(process.execPath, exe);
else {
  // Le blob doit être injecté dans la même version de Node que celle qui l'a produit.
  const base = `https://nodejs.org/dist/${process.version}`;
  console.log(`Téléchargement de Node ${process.version} pour Windows…`);
  const [binaire, sommes] = await Promise.all([
    fetch(`${base}/win-x64/node.exe`).then((r) => r.arrayBuffer()),
    fetch(`${base}/SHASUMS256.txt`).then((r) => r.text()),
  ]);
  const attendu = sommes.split('\n').find((l) => l.endsWith(' win-x64/node.exe'))?.split(' ')[0];
  const recu = createHash('sha256').update(Buffer.from(binaire)).digest('hex');
  if (recu !== attendu) throw new Error('Le fichier node.exe téléchargé est corrompu.');
  writeFileSync(exe, Buffer.from(binaire));
}
chmodSync(exe, 0o755);
if (cible === 'darwin') execFileSync('codesign', ['--remove-signature', exe]);
await inject(exe, 'NODE_SEA_BLOB', readFileSync(`${sortie}/jeu.blob`), {
  sentinelFuse: 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
  ...(cible === 'darwin' ? { machoSegmentName: 'NODE_SEA' } : {}),
});
if (cible === 'darwin') execFileSync('codesign', ['--sign', '-', exe]);
console.log(`\nPrêt : ${exe} (${(statSync(exe).size / 1e6).toFixed(0)} Mo)`);
