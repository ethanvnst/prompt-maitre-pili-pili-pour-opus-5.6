import { exec } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import { validerCatalogue } from '../partage/catalogue.ts';
import { ActionRefusee } from '../partage/moteur.ts';
import type { Action, Catalogue } from '../partage/types.ts';
import { trouverAdresses } from './reseau.ts';
import { chargerSite, estExecutable, lireDonnees } from './ressources.ts';
import { Salon, type OrdreHote } from './salon.ts';

const PORT_VOULU = Number(process.env.PORT) || 3000;
const OUVRIR = !process.argv.includes('--sans-navigateur');
const VITESSE = Number(process.env.PILI_VITESSE) || 1; // tests automatiques uniquement

function chargerCatalogue(): Catalogue {
  try {
    const [missions, speciales, gages] = ['missions.json', 'speciales.json', 'gages.json'].map((f) => {
      const { texte, origine } = lireDonnees(f);
      try { return JSON.parse(texte); } catch (e) { throw new Error(`${origine} n'est pas un JSON valide : ${(e as Error).message}`); }
    });
    return validerCatalogue(missions, speciales, gages);
  } catch (e) {
    console.error(`\n  Impossible de charger les cartes.\n\n${(e as Error).message}\n\n  Corrige le fichier indiqué puis relance le jeu.\n`);
    process.exit(1);
  }
}

const salon = new Salon(chargerCatalogue(), VITESSE);
const site = chargerSite();
/** Donne les droits d'hôte à l'écran de table ouvert par le lanceur. */
const cleTable = randomBytes(9).toString('base64url');

const app = express();
app.disable('x-powered-by');
app.get('/api/info', (_req, res) => { res.json({ app: 'pili-pili', version: 1 }); });
app.use((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.status(405).end(); return; }
  const f = site.get(req.path);
  const fichier = f ?? site.get('/index.html');
  if (!fichier) { res.status(503).type('text/plain').send('Interface non construite : lance « npm run build ».'); return; }
  if (!f && /\.\w+$/.test(req.path)) { res.status(404).end(); return; }
  res.setHeader('Content-Type', fichier.type);
  res.setHeader('Cache-Control', req.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end(req.method === 'HEAD' ? undefined : fichier.contenu);
});

const http = createServer(app);
const io = new Server(http, {
  maxHttpBufferSize: 20_000,
  // Un téléphone mis en veille est vite signalé absent, mais retrouve sa place dès son retour.
  pingInterval: 8000,
  pingTimeout: 12_000,
  // Seules les pages servies par ce serveur peuvent s'y connecter.
  allowRequest: (req, suite) => {
    const { origin, host } = req.headers;
    let ok = !origin;
    try { ok ||= new URL(origin!).host === host; } catch { /* origine illisible */ }
    suite(null, ok);
  },
});

type Reponse = (r: { ok: true; jeton?: string } | { ok: false; erreur: string }) => void;
type Membre = NonNullable<ReturnType<Salon['parJeton']>>;
interface Lien { membre: Membre | null; table: boolean; tableHote: boolean }
const liens = new Map<Socket, Lien>();

const estLocal = (s: Socket) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(s.handshake.address);
const peutCommander = (l: Lien) => l.tableHote || (!!l.membre && l.membre.id === salon.hote);

let envoiPrevu = false;
salon.auChangement = () => {
  if (envoiPrevu) return;
  envoiPrevu = true;
  setImmediate(() => {
    envoiPrevu = false;
    for (const [s, l] of liens) {
      if (l.membre && !salon.membres.includes(l.membre)) { l.membre = null; s.emit('exclu'); }
      s.emit('etat', salon.vue(l.membre, l.table, peutCommander(l)));
    }
  });
};

io.on('connection', (s) => {
  const lien: Lien = { membre: null, table: false, tableHote: false };
  liens.set(s, lien);
  let jetons = 30; // limite les rafales : 30 messages puis 15 par seconde
  const recharge = setInterval(() => { jetons = Math.min(30, jetons + 15); }, 1000);

  const ecouter = (nom: string, f: (d: Record<string, unknown>) => { jeton?: string } | void) => {
    s.on(nom, (d: unknown, rep?: unknown) => {
      const repondre: Reponse = typeof rep === 'function' ? (rep as Reponse) : () => {};
      if (--jetons < 0) { repondre({ ok: false, erreur: 'Doucement ! Réessaie dans une seconde.' }); return; }
      try {
        repondre({ ok: true, ...(f(d && typeof d === 'object' ? (d as Record<string, unknown>) : {}) ?? {}) });
      } catch (e) {
        if (!(e instanceof ActionRefusee)) console.error(e);
        repondre({ ok: false, erreur: e instanceof ActionRefusee ? e.message : 'Petit souci côté serveur. Réessaie.' });
      }
    });
  };
  const attacher = (m: Membre) => {
    if (lien.membre === m) return;
    if (lien.membre) salon.deconnecter(lien.membre);
    lien.membre = m;
    salon.connecter(m);
  };
  const actualiser = () => s.emit('etat', salon.vue(lien.membre, lien.table, peutCommander(lien)));

  ecouter('bonjour', (d) => {
    lien.table = d.role === 'table';
    lien.tableHote = lien.table && (estLocal(s) || d.cle === cleTable);
    const m = lien.table ? null : salon.parJeton(d.jeton);
    if (m) attacher(m);
    actualiser();
  });
  ecouter('rejoindre', (d) => {
    if (lien.table) throw new ActionRefusee('Cet écran sert de table. Rejoins depuis un téléphone.');
    if (lien.membre) { salon.modifierProfil(lien.membre.id, d.nom, d.avatar); return { jeton: lien.membre.jeton }; }
    const m = salon.rejoindre(d.nom, d.avatar);
    attacher(m);
    return { jeton: m.jeton };
  });
  ecouter('quitter', () => { if (lien.membre) salon.quitter(lien.membre.id); });
  ecouter('action', (d) => {
    if (!lien.membre) throw new ActionRefusee('Rejoins la table d’abord.');
    const a = d as Action;
    if (a.type === 'passer' && !(Array.isArray(a.uids) && a.uids.every((u) => typeof u === 'string'))) throw new ActionRefusee('Choix illisible.');
    salon.agir(lien.membre.id, a);
  });
  ecouter('hote', (d) => {
    if (!peutCommander(lien)) throw new ActionRefusee('Réservé à l’hôte.');
    salon.ordonner(d as OrdreHote);
  });
  let dernierReaction = 0;
  ecouter('reaction', (d) => {
    const i = Number(d.i);
    if (!lien.membre || !Number.isInteger(i) || i < 0 || i > 5 || Date.now() - dernierReaction < 400) return;
    dernierReaction = Date.now();
    io.emit('reaction', { joueur: lien.membre.id, i, cle: `${s.id}-${dernierReaction}` });
  });
  s.on('disconnect', () => {
    clearInterval(recharge);
    liens.delete(s);
    if (lien.membre && salon.membres.includes(lien.membre)) salon.deconnecter(lien.membre);
  });
});

function ouvrirNavigateur(url: string) {
  if (!OUVRIR) return;
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => { /* sans navigateur, l'adresse reste affichée dans la fenêtre */ });
}

async function demarrer(port: number) {
  http.once('error', async (e: NodeJS.ErrnoException) => {
    if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') { console.error(`\n  Démarrage impossible : ${e.message}\n`); process.exit(1); }
    // Double-clic par mégarde : si le jeu tourne déjà, on rouvre simplement son écran.
    const deja = await fetch(`http://127.0.0.1:${port}/api/info`, { signal: AbortSignal.timeout(1000) })
      .then((r) => r.json() as Promise<{ app?: string }>).then((j) => j.app === 'pili-pili').catch(() => false);
    if (deja) {
      console.log('\n  Pili Pili tourne déjà : je rouvre l’écran de table.\n');
      ouvrirNavigateur(`http://localhost:${port}/table`);
      setTimeout(() => process.exit(0), 1500);
      return;
    }
    if (port >= PORT_VOULU + 10) { console.error('\n  Aucun port libre entre 3000 et 3010.\n'); process.exit(1); }
    demarrer(port + 1);
  });
  http.listen(port, '0.0.0.0', async () => {
    http.removeAllListeners('error');
    http.on('error', (e) => console.error(e));
    salon.adresses = await trouverAdresses(port);
    salon.auChangement();
    // L'adresse change si le PC passe d'un Wi-Fi à l'autre : on revérifie régulièrement.
    setInterval(async () => {
      const a = await trouverAdresses(port);
      if (a.map((x) => x.url).join() !== salon.adresses.map((x) => x.url).join()) { salon.adresses = a; salon.auChangement(); }
    }, 15_000).unref();
    const [principale] = salon.adresses;
    console.log(`
  ────────────────────────────────────────────────────
   PILI PILI, version maison : la table est ouverte
  ────────────────────────────────────────────────────
   Écran de table (ce PC) : http://localhost:${port}/table
   Téléphones (même Wi-Fi) : ${principale?.url ?? 'aucun réseau détecté, vérifie le Wi-Fi'}
   Table sur une autre télé : ${principale ? `${principale.url}/table?cle=${cleTable}` : '—'}

   Laisse cette fenêtre ouverte pendant la partie.
   Pour arrêter : ferme-la, ou Ctrl+C.
`);
    ouvrirNavigateur(`http://localhost:${port}/table`);
  });
}

if (estExecutable) process.title = 'Pili Pili';
demarrer(PORT_VOULU);
