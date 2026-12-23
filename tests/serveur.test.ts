import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { after, before, test } from 'node:test';
import { io, type Socket } from 'socket.io-client';
import type { VueSalon } from '../partage/types.ts';

const port = 3950 + Math.floor(Math.random() * 40);
const base = `http://127.0.0.1:${port}`;
let serveur: ChildProcess;
let lan = '';
const ouverts: Socket[] = [];

before(async () => {
  serveur = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', 'serveur/index.ts', '--sans-navigateur'],
    { env: { ...process.env, PORT: String(port), PILI_VITESSE: '0.02' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((ok) => serveur.stdout!.on('data', (d) => {
    lan = String(d).match(/Téléphones[^:]*: (http:\S+)/)?.[1] ?? lan;
    if (String(d).includes('Laisse cette')) ok();
  }));
});
after(() => { ouverts.forEach((s) => s.close()); serveur.kill(); });

class Client {
  s: Socket; vue!: VueSalon; jeton = '';
  constructor(url: string, extra: object = {}) {
    this.s = io(url, { forceNew: true, transports: ['websocket'], ...extra });
    ouverts.push(this.s);
    this.s.on('etat', (v: VueSalon) => { this.vue = v; });
  }
  envoyer(nom: string, d: object = {}): Promise<{ ok: boolean; erreur?: string; jeton?: string }> { return this.s.timeout(3000).emitWithAck(nom, d); }
  async jusqua(f: (v: VueSalon) => boolean, quoi: string) {
    for (let i = 0; i < 300; i++) { if (this.vue && f(this.vue)) return this.vue; await new Promise((r) => setTimeout(r, 10)); }
    assert.fail(`jamais arrivé : ${quoi}`);
  }
  async entrer(nom: string) {
    await this.envoyer('bonjour', { role: 'joueur' });
    const r = await this.envoyer('rejoindre', { nom, avatar: 0 });
    assert.ok(r.ok, r.erreur);
    this.jeton = r.jeton!;
    return this;
  }
}

test('salon, droits, partie, reconnexion et relais par un robot', async () => {
  const table = new Client(base);
  await table.envoyer('bonjour', { role: 'table' });
  const a = await new Client(base).entrer('Léa');
  const b = await new Client(base).entrer('Léa');
  await table.jusqua((v) => v.joueurs.length === 2, 'deux personnes');
  assert.deepEqual(table.vue.joueurs.map((j) => j.nom), ['Léa', 'Léa 2'], 'prénoms distincts');
  assert.notEqual(table.vue.joueurs[0].avatar, table.vue.joueurs[1].avatar, 'avatars distincts');

  assert.equal((await a.envoyer('hote', { type: 'config', config: { mode: 'extra', cumul: 'jamais' } })).ok, true);
  assert.equal((await b.envoyer('hote', { type: 'lancer' })).ok, false, 'seul l’hôte commande');
  assert.equal((await b.envoyer('rejoindre', { nom: '   ' })).ok, false, 'prénom vide refusé');

  assert.equal((await a.envoyer('hote', { type: 'lancer' })).ok, true);
  await a.envoyer('action', { type: 'pret' });
  await b.envoyer('action', { type: 'pret' });
  await a.jusqua((v) => v.phase === 'paris' || v.phase === 'echange', 'distribution');
  assert.equal(table.vue.moi, null);
  assert.ok(!JSON.stringify(b.vue).includes(a.jeton), 'le jeton d’autrui ne circule jamais');

  // Arrivée en cours de partie : spectateur, aucune carte visible.
  const c = await new Client(base).entrer('Zoé');
  await c.jusqua((v) => v.jeSuisSpectateur, 'spectateur');
  assert.equal(c.vue.moi, null);
  assert.equal((await c.envoyer('action', { type: 'parier', valeur: 0 })).ok, false);

  // Le téléphone de B s'éteint puis revient : même place, mêmes cartes.
  const avant = b.vue.monId;
  b.s.close();
  await a.jusqua((v) => v.joueurs.some((j) => j.id === avant && !j.connecte), 'absence signalée');
  const retour = new Client(base);
  await retour.envoyer('bonjour', { role: 'joueur', jeton: b.jeton });
  await retour.jusqua((v) => v.monId === avant && v.moi !== null, 'retour en place');

  // B repart ; l'hôte confie sa place à un robot, qui joue pendant que A joue aussi en automatique.
  retour.s.close();
  await a.envoyer('hote', { type: 'relais', id: avant, actif: true });
  const depart = a.vue.manche!.numero;
  await a.envoyer('hote', { type: 'relais', id: a.vue.monId, actif: true });
  for (let i = 0; i < 400 && a.vue.phase !== 'partie_finie' && a.vue.manche!.numero === depart; i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(a.vue.phase === 'partie_finie' || a.vue.manche!.numero > depart, 'la partie avance avec les relais');
});

test('messages farfelus : refus propre, serveur debout', async () => {
  const x = new Client(base);
  await x.envoyer('bonjour', { role: 'joueur', jeton: { $ne: 1 } });
  for (const [nom, d] of [['action', { type: 'jouer' }], ['action', { type: 'passer', uids: 4 }], ['hote', { type: 'arreter' }], ['reaction', { i: 99 }]] as const) {
    const r = await x.envoyer(nom, d);
    if (nom !== 'reaction') assert.equal(r.ok, false);
  }
  x.s.emit('action', null); x.s.emit('hote', 'x'); x.s.emit('rejoindre', []);
  assert.equal((await fetch(`${base}/api/info`)).status, 200);
});

test('depuis une autre machine : pas de droits d’hôte sans la clé, site tiers bloqué', async () => {
  if (!lan) return;
  const tele = new Client(lan);
  await tele.envoyer('bonjour', { role: 'table' });
  assert.equal((await tele.envoyer('hote', { type: 'arreter' })).ok, false);
  const pirate = io(base, { forceNew: true, transports: ['websocket'], reconnection: false, extraHeaders: { origin: 'http://exemple.test' } });
  ouverts.push(pirate);
  assert.equal(await new Promise((ok) => { pirate.once('connect', () => ok('connecté')); pirate.once('connect_error', () => ok('refusé')); }), 'refusé');
});
