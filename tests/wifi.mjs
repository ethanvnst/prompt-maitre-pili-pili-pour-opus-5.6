/**
 * Conditions réelles d'un téléphone : page ouverte en http:// sur l'adresse Wi-Fi (pas « localhost »),
 * donc sans API réservées au HTTPS. Vérifie écran allumé, veille/retour, et la reprise après coupure du serveur.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const port = 3700 + Math.floor(Math.random() * 90);
const lancer = async () => {
  const s = spawn(process.execPath, ['dist/serveur.cjs', '--sans-navigateur'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  const texte = await new Promise((ok) => { let t = ''; s.stdout.on('data', (d) => { t += d; if (t.includes('Laisse cette')) ok(t); }); });
  return { s, url: texte.match(/Téléphones[^:]*: (http:\S+)/)?.[1] };
};
let { s, url } = await lancer();
assert.ok(url && !url.includes('localhost'), 'adresse Wi-Fi trouvée');
// Un éventuel proxy système ne doit pas s'interposer entre le navigateur et le serveur local.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k)));
const nav = await chromium.launch({ env, args: ['--no-proxy-server'] });
const ctx = await nav.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1 });
await ctx.addInitScript(() => { const c = document.createElement.bind(document); document.createElement = (n, o) => { const e = c(n, o); if (n === 'video') window.__video = e; return e; }; });
// « node tests/wifi.mjs sans-websocket » simule un antivirus qui coupe les WebSockets.
const sansWs = process.argv.includes('sans-websocket');
if (sansWs) await ctx.addInitScript(() => { window.WebSocket = class { constructor() { setTimeout(() => this.onerror?.(new Event('error')), 20); } close() {} send() {} }; });
const p = await ctx.newPage();
let ws = 0;
p.on('websocket', (w) => w.on('framereceived', () => { ws++; }));
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message));
const externes = [];
p.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) externes.push(r.url()); });
await p.goto(url);
assert.equal(await p.evaluate(() => isSecureContext), false, 'contexte non sécurisé, comme en vrai');
await p.getByLabel('Ton prénom').fill('Léa');
await p.getByRole('button', { name: "S'asseoir à la table" }).tap();
await p.getByText('Autour de la table').waitFor();
await p.waitForTimeout(800);
console.log('vidéo anti-veille active :', await p.evaluate(() => !!window.__video && !window.__video.paused));
await p.reload();
await p.getByText('Autour de la table').waitFor();
console.log('page rechargée : place retrouvée');
await p.getByRole('button', { name: 'Ajouter un robot' }).tap();
await p.getByRole('button', { name: 'Lancer la partie' }).tap();
await p.getByRole('button', { name: 'Compris, distribue !' }).waitFor();
await ctx.setOffline(true); await p.waitForTimeout(300); await ctx.setOffline(false);
s.kill();
await p.getByText('Connexion perdue').waitFor({ timeout: 5000 });
({ s, url } = await lancer());
await p.getByLabel('Ton prénom').waitFor({ timeout: 8000 });
console.log('serveur relancé : le téléphone revient seul à l’accueil, prénom prérempli :', await p.getByLabel('Ton prénom').inputValue());
assert.deepEqual(externes, [], 'aucune requête hors du réseau local');
assert.deepEqual(erreurs, []);
await nav.close(); s.kill();
console.log(`OK, aucune requête externe, transport : ${ws ? 'WebSocket' : 'HTTP de repli'}`);
process.exit(0);
