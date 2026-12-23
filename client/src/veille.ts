import NoSleep from 'nosleep.js';

/**
 * Garde l'écran allumé. L'API Wake Lock n'existe qu'en HTTPS ; sur http://192.168…, NoSleep
 * retombe sur une micro-vidéo muette en boucle, qui empêche elle aussi la mise en veille.
 */
let instance: NoSleep | null = null;
export async function garderEveille() {
  try {
    instance ??= new NoSleep();
    if (!instance.isEnabled) await instance.enable();
  } catch { /* économie d'énergie active : l'écran s'éteindra normalement */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) instance = null; });
