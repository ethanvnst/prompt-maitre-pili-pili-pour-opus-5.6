import { useEffect, useSyncExternalStore } from 'react';
import { io } from 'socket.io-client';
import type { Action, Mission, VueSalon } from '../../partage/types.ts';

export interface Reaction { joueur: string; i: number; cle: string }
interface Etat { vue: VueSalon | null; connecte: boolean; message: { texte: string; n: number } | null; reactions: Reaction[] }

export const estTable = location.pathname.startsWith('/table');
const CLE = 'pili-jeton';
/** localStorage peut être refusé (navigation privée stricte) : on garde alors le jeton en mémoire. */
let jetonMemoire: string | null = null;
const lireJeton = () => { try { return localStorage.getItem(CLE) ?? jetonMemoire; } catch { return jetonMemoire; } };
const ecrireJeton = (j: string | null) => {
  jetonMemoire = j;
  try { if (j) localStorage.setItem(CLE, j); else localStorage.removeItem(CLE); } catch { /* mémoire seule */ }
};

// Certains antivirus et proxys bloquent les WebSockets : on retombe alors sur de simples requêtes HTTP.
const socket = io({ transports: ['websocket', 'polling'], tryAllTransports: true, reconnectionDelay: 400, reconnectionDelayMax: 2000 });
let etat: Etat = { vue: null, connecte: false, message: null, reactions: [] };
const abonnes = new Set<() => void>();
const changer = (e: Partial<Etat>) => { etat = { ...etat, ...e }; abonnes.forEach((f) => f()); };

let compteur = 0;
export function prevenir(texte: string) {
  const n = ++compteur;
  changer({ message: { texte, n } });
  setTimeout(() => { if (etat.message?.n === n) changer({ message: null }); }, 3500);
}

const saluer = () => socket.emit('bonjour', {
  role: estTable ? 'table' : 'joueur', jeton: lireJeton(), cle: new URLSearchParams(location.search).get('cle') ?? undefined,
});
socket.on('connect', () => { changer({ connecte: true }); saluer(); });
socket.on('disconnect', () => changer({ connecte: false }));
socket.on('etat', (vue: VueSalon) => changer({ vue }));
socket.on('exclu', () => { ecrireJeton(null); prevenir('Ta place a été libérée.'); });
socket.on('reaction', (r: Reaction) => {
  changer({ reactions: [...etat.reactions.slice(-20), r] });
  setTimeout(() => changer({ reactions: etat.reactions.filter((x) => x.cle !== r.cle) }), 2400);
});
// Au retour de veille, iOS garde parfois une connexion morte : on force la reprise.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !socket.connected) socket.connect(); });

type Retour = { ok: boolean; erreur?: string; jeton?: string };
function envoyer(nom: string, donnees: unknown): Promise<Retour> {
  if (!socket.connected) { prevenir('Connexion perdue, je me reconnecte…'); return Promise.resolve({ ok: false }); }
  return socket.timeout(5000).emitWithAck(nom, donnees).then(
    (r: Retour) => { if (!r.ok) prevenir(r.erreur ?? 'Action refusée.'); return r; },
    () => { prevenir('Le serveur ne répond pas. Réessaie.'); return { ok: false }; },
  );
}
export const agir = (a: Action) => envoyer('action', a);
export const commander = (o: Record<string, unknown> & { type: string }) => envoyer('hote', o);
export const reagir = (i: number) => socket.emit('reaction', { i });
export const quitter = async () => { const r = await envoyer('quitter', {}); if (r.ok) ecrireJeton(null); };
export async function rejoindre(nom: string, avatar: number) {
  const r = await envoyer('rejoindre', { nom, avatar });
  if (r.ok && r.jeton) ecrireJeton(r.jeton);
  return r.ok;
}

export function useSalon(): Etat {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => etat);
}

/** Applique la palette du mode en cours à toute la page. */
export function useAmbiance(mode: string | undefined) {
  useEffect(() => {
    if (!mode) return;
    document.documentElement.dataset.mode = mode;
    const fond = getComputedStyle(document.documentElement).getPropertyValue('--fond').trim();
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', fond);
  }, [mode]);
}

export type { Mission };
