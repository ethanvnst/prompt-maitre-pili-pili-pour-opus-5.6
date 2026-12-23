import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize, relative, sep } from 'node:path';

/**
 * Accès aux fichiers du jeu, que l'on tourne depuis le dossier du projet
 * ou depuis l'exécutable autonome (où tout est embarqué).
 */
interface Sea { isSea(): boolean; getAsset(cle: string): ArrayBuffer; getAsset(cle: string, enc: string): string }
let sea: Sea | null = null;
try {
  const s = createRequire(join(process.cwd(), 'x.js'))('node:sea') as Sea;
  if (s.isSea()) sea = s;
} catch { /* version de Node sans node:sea */ }

export const estExecutable = sea !== null;
const base = estExecutable ? dirname(process.execPath) : dirname(process.argv[1] ?? '.');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.ico': 'image/x-icon',
};

export interface Fichier { contenu: Buffer; type: string }

export function chargerSite(): Map<string, Fichier> {
  const site = new Map<string, Fichier>();
  const ajouter = (chemin: string, contenu: Buffer) =>
    site.set(`/${chemin}`, { contenu, type: TYPES[extname(chemin)] ?? 'application/octet-stream' });
  if (sea) {
    const liste = JSON.parse(sea.getAsset('liste.json', 'utf8')) as string[];
    for (const f of liste) ajouter(f, Buffer.from(sea.getAsset(`public/${f}`)));
    return site;
  }
  const racine = join(base, 'public');
  const parcourir = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) parcourir(p);
      else ajouter(relative(racine, p).split(sep).join('/'), readFileSync(p));
    }
  };
  if (existsSync(racine)) parcourir(racine);
  return site;
}

/** Les fichiers de `donnees/` posés à côté du programme priment : ils sont faits pour être modifiés. */
export function lireDonnees(nom: string): { texte: string; origine: string } {
  for (const d of [join(base, 'donnees'), normalize(join(base, '..', 'donnees')), join(process.cwd(), 'donnees')]) {
    const p = join(d, nom);
    if (existsSync(p)) return { texte: readFileSync(p, 'utf8').replace(/^\uFEFF/, ''), origine: p };
  }
  if (sea) return { texte: sea.getAsset(`donnees/${nom}`, 'utf8'), origine: 'version intégrée' };
  throw new Error(`Fichier introuvable : donnees/${nom}`);
}
