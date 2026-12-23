/**
 * Partie jouée de bout en bout dans de vrais navigateurs : 1 écran de table + N téléphones qui cliquent.
 * node tests/navigateur.mjs [mode] [téléphones] [robots] [dossier de captures]
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const [mode = 'classique', nb = '3', robots = '0', captures = '', manches = '3', appareil = 'iPhone 14'] = process.argv.slice(2);
const N = Number(nb);
const [largeur, hauteur] = (process.env.PILI_TAILLE ?? '1440x810').split('x').map(Number);
const port = 3400 + Math.floor(Math.random() * 500);
const serveur = spawn(process.execPath, ['dist/serveur.cjs', '--sans-navigateur'], { env: { ...process.env, PORT: String(port), PILI_VITESSE: '0.12' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => serveur.stdout.on('data', (d) => String(d).includes('Laisse cette') && ok()));
if (captures) mkdirSync(captures, { recursive: true });
const nav = await chromium.launch();
const erreurs = [];
const surveiller = (p, qui) => {
  p.on('pageerror', (e) => { if (!/Wake Lock/.test(e.message)) erreurs.push(`${qui} : ${e.message}`); });
  // Le navigateur sans écran refuse le verrou de veille : sans rapport avec le jeu.
  p.on('console', (m) => m.type() === 'error' && !/Wake Lock/.test(m.text()) && erreurs.push(`${qui} : ${m.text()}`));
};
const prises = new Set();
const photo = async (p, nom) => {
  if (!captures || prises.has(nom)) return;
  prises.add(nom);
  await p.screenshot({ path: `${captures}/${mode}-${nom}.png` }).catch(() => {});
};

const table = await (await nav.newContext({ viewport: { width: largeur, height: hauteur } })).newPage();
surveiller(table, 'table');
await table.goto(`http://localhost:${port}/table`);
await table.getByText('La table attend du monde').waitFor();
const noms = ['Léa', 'Maximilien', 'Zoé', 'Karim', 'Inès', 'Tom', 'Noémie', 'Hugo'];
const tels = [];
for (let i = 0; i < N; i++) {
  const p = await (await nav.newContext({ ...devices[appareil], deviceScaleFactor: 1 })).newPage();
  surveiller(p, noms[i]);
  await p.goto(`http://localhost:${port}/`);
  await p.getByLabel('Ton prénom').fill(noms[i]);
  if (i === 0) await photo(p, 'tel-rejoindre');
  await p.getByRole('button', { name: "S'asseoir à la table" }).click();
  await p.getByText('Autour de la table').waitFor();
  tels.push(p);
}
await table.getByRole('radio', { name: new RegExp({ classique: '^Classique', extra: '^Extra', fusion: '^Fusion' }[mode]) }).click();
for (let i = 0; i < Number(robots); i++) await table.getByRole('button', { name: 'Ajouter un robot' }).click();
await table.getByRole('button', { name: 'Réglages' }).click();
await table.getByRole('switch', { name: /Soirée pimentée/ }).click();
for (let i = 0; i < Number(manches); i++) await table.getByRole('button', { name: 'Augmenter : Nombre de manches' }).click();
if (process.env.PILI_MISSIONS) {
  // Restreint la pioche à quelques missions, pour photographier un cas précis.
  const { io } = await import('socket.io-client');
  const gardees = process.env.PILI_MISSIONS.split(',');
  const s = io(`http://127.0.0.1:${port}`);
  const vue = new Promise((ok) => s.once('etat', ok));
  s.emit('bonjour', { role: 'table' });
  const missionsExclues = (await vue).missionsCatalogue.map((m) => m.id).filter((id) => !gardees.includes(id));
  await s.emitWithAck('hote', { type: 'config', config: { missionsExclues } });
  s.close();
}
await table.waitForTimeout(300);
await photo(table, 'table-reglages');
await table.getByRole('button', { name: 'Fermer' }).click();
await table.waitForTimeout(400);
await photo(table, 'table-salon');
await photo(tels[0], 'tel-salon-hote');
if (tels[1]) await photo(tels[1], 'tel-salon');
await tels[0].getByRole('button', { name: 'Lancer la partie' }).click();

const cliquer = (l) => l.click({ timeout: 700 }).then(() => true, () => false);
const vu = (l) => l.isVisible().catch(() => false);
let tours = 0, fini = false;
const compteurs = { paris: 0, cartes: 0, echanges: 0, sabotages: 0, precisions: 0 };
async function piloter(p, i) {
  const hasard = (l) => l[Math.floor(Math.random() * l.length)];
  while (!fini) {
    tours++;
    if (await vu(p.getByRole('button', { name: 'Revanche' })) || await vu(p.getByText("L'hôte peut lancer la revanche."))) return;
    if (await vu(p.getByText('Tu es le Saboteur'))) {
      await photo(p, 'tel-saboteur'); await photo(table, 'table-saboteur');
      if (await cliquer(p.locator('button:has(h3)').first())) compteurs.sabotages++;
    } else if (await vu(p.getByRole('button', { name: 'Compris, distribue !' }))) {
      await p.waitForTimeout(250); await photo(p, 'tel-mission'); await photo(table, 'table-mission');
      await cliquer(p.getByRole('button', { name: 'Compris, distribue !' }));
    } else if (await vu(p.getByRole('radiogroup', { name: 'Ton pari' }))) {
      await p.waitForTimeout(350);
      const choix = await p.getByRole('radiogroup', { name: 'Ton pari' }).getByRole('radio').all();
      const ok = [];
      for (const c of choix) if (!(await c.getAttribute('aria-label').catch(() => 'interdit'))?.includes('interdit')) ok.push(c);
      if (ok.length && await cliquer(hasard(ok.slice(0, 4)))) {
        await photo(p, 'tel-pari'); await photo(table, 'table-paris');
        if (await cliquer(p.getByRole('button', { name: /^Parier/ }))) compteurs.paris++;
      }
    } else if (await vu(p.getByText(/^Surprise/))) {
      await photo(p, 'tel-surprise');
      const r = p.getByRole('radiogroup', { name: /Qui viser|Quelle valeur/ }).getByRole('radio').first();
      if (await vu(r)) await cliquer(r);
      if (await cliquer(p.getByRole('button', { name: /^(Annoncer|Valider)/ }))) compteurs.precisions++;
    } else if (await vu(p.getByRole('button', { name: /^(Choisis \d carte|Donner)/ }))) {
      const m = await p.getByRole('list', { name: 'Ta main' }).getByRole('button').all();
      const libelle = await p.getByRole('button', { name: /^(Choisis \d carte|Donner)/ }).textContent().catch(() => '');
      const k = Number(libelle.match(/Choisis (\d)/)?.[1] ?? 0);
      // On touche le bord gauche : c'est la partie visible des cartes qui se chevauchent.
      for (const c of m.slice(0, k)) await c.click({ position: { x: 8, y: 30 }, timeout: 700 }).catch(() => {});
      await photo(p, 'tel-echange'); await photo(table, 'table-echange');
      if (await cliquer(p.getByRole('button', { name: /^Donner/ }))) compteurs.echanges++;
    } else if (await vu(p.getByRole('button', { name: 'À toi ! Choisis une carte' }))) {
      await photo(p, 'tel-a-toi');
      const m = await p.getByRole('list', { name: 'Ta main' }).getByRole('button').all();
      if (m.length) await hasard(m).click({ position: { x: 8, y: 30 }, timeout: 700 }).catch(() => {});
    } else if (await vu(p.getByRole('radiogroup', { name: /Qui viser|Quelle valeur/ }))) {
      await cliquer(p.getByRole('radiogroup', { name: /Qui viser|Quelle valeur/ }).getByRole('radio').last());
      await photo(p, 'tel-speciale');
      if (await cliquer(p.getByRole('button', { name: /^(Jouer|Bâillon sur|Troc forcé sur)/ }))) compteurs.cartes++;
    } else if (await vu(p.getByRole('button', { name: /^Jouer/ }))) {
      if (await vu(p.getByLabel('Valeur du Joker'))) await photo(p, 'tel-joker');
      await photo(p, 'tel-jouer'); await photo(table, 'table-pli');
      if (await cliquer(p.getByRole('button', { name: /^Jouer/ }))) compteurs.cartes++;
    } else if (await vu(p.getByRole('button', { name: /^(Manche suivante|Voir le résultat final)$/ }))) {
      if (i === 0) { await p.waitForTimeout(700); await photo(p, 'tel-scores'); await photo(table, 'table-scores'); }
      await cliquer(p.getByRole('button', { name: /^(Manche suivante|Voir le résultat final)$/ }));
    } else {
      if (await vu(table.getByText(/remporte le pli/))) await photo(table, 'table-pli-gagne');
      await photo(p, 'tel-attente');
      await p.waitForTimeout(80);
    }
  }
}
const limite = setTimeout(() => { fini = true; erreurs.push('Temps dépassé : partie bloquée ?'); }, Number(process.env.PILI_LIMITE ?? 100) * 1000);
await Promise.all(tels.map(piloter));
clearTimeout(limite);
await tels[0].waitForTimeout(700);
if (erreurs.length) { for (let i = 0; i < N; i++) await photo(tels[i], `blocage-tel${i}`); await photo(table, 'blocage-table'); }
await photo(table, 'table-fin'); await photo(tels[0], 'tel-fin');
await nav.close();
serveur.kill();
console.log(`${mode}, ${N} téléphones, ${robots} robots :`, JSON.stringify(compteurs), erreurs.length ? `\nERREURS\n${[...new Set(erreurs)].join('\n')}` : 'aucune erreur');
process.exit(erreurs.length ? 1 : 0);
