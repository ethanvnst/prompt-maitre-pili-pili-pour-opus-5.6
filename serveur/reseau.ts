import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import QRCode from 'qrcode';
import type { Adresse } from '../partage/types.ts';

// Cartes réseau créées par des logiciels : un téléphone ne peut pas les joindre.
const NOMS_VIRTUELS = /docker|veth|^br-|vethernet|wsl|hyper-?v|virtualbox|vboxnet|vmware|vmnet|utun|^tun|^tap|tap-|tailscale|zerotier|hamachi|wireguard|^wg|ppp|vpn|nordlynx|proton|openvpn|loopback|bluetooth|^awdl|^llw|^bridge|^virbr|^lxc|^podman|^cni|^flannel/i;
const MAC_VIRTUELLES = ['00:05:69', '00:0c:29', '00:1c:14', '00:50:56', '08:00:27', '0a:00:27', '00:15:5d', '02:42'];

interface Carte { address: string; family: string | number; internal: boolean; mac: string }

export function classerAdresses(interfaces: Record<string, Carte[] | undefined>, sortante: string | null): { ip: string; nom: string }[] {
  const trouvees: { ip: string; nom: string; note: number }[] = [];
  for (const [nom, cartes] of Object.entries(interfaces)) {
    for (const c of cartes ?? []) {
      if ((c.family !== 'IPv4' && c.family !== 4) || c.internal || c.address.startsWith('169.254.')) continue;
      const virtuelle = NOMS_VIRTUELS.test(nom) || MAC_VIRTUELLES.some((m) => c.mac.toLowerCase().startsWith(m));
      let note = 0;
      if (virtuelle) note -= 100;
      if (/wi-?fi|wlan|^wl|sans fil|airport/i.test(nom)) note += 20;
      else if (/^en\d|^eth|ethernet|^enp|^eno/i.test(nom)) note += 10;
      if (c.address.startsWith('192.168.')) note += 6;
      else if (c.address.startsWith('10.')) note += 4;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(c.address)) note += 2;
      if (c.address === sortante) note += 15;
      trouvees.push({ ip: c.address, nom, note });
    }
  }
  trouvees.sort((a, b) => b.note - a.note);
  // On ne garde les cartes virtuelles que s'il n'y a rien d'autre.
  const reelles = trouvees.filter((t) => t.note > -50);
  return (reelles.length ? reelles : trouvees).map(({ ip, nom }) => ({ ip, nom }));
}

/** Adresse de la carte utilisée pour sortir de la machine. Aucun paquet n'est envoyé : UDP « connecté » suffit. */
function adresseSortante(): Promise<string | null> {
  return new Promise((ok) => {
    const s = createSocket('udp4');
    const finir = (v: string | null) => { clearTimeout(t); try { s.close(); } catch { /* déjà fermé */ } ok(v); };
    const t = setTimeout(() => finir(null), 500);
    s.once('error', () => finir(null));
    try {
      s.connect(53, '192.0.2.1', () => { try { finir(s.address().address); } catch { finir(null); } });
    } catch { finir(null); }
  });
}

export async function trouverAdresses(port: number): Promise<Adresse[]> {
  const liste = classerAdresses(networkInterfaces(), await adresseSortante());
  return Promise.all(liste.map(async ({ ip, nom }) => {
    const url = `http://${ip}:${port}`;
    const qr = await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1a1210', light: '#0000' } });
    return { ip, nom, url, qr };
  }));
}
