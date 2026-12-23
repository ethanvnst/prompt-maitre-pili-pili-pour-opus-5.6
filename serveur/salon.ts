import { randomBytes } from 'node:crypto';
import { choisirAction } from '../partage/bot.ts';
import { configParDefaut, fusionnerConfig } from '../partage/config.ts';
import { ActionRefusee, composerPioche, Partie } from '../partage/moteur.ts';
import type { Action, Adresse, Catalogue, Config, JoueurVue, VueSalon } from '../partage/types.ts';

interface Membre {
  id: string;
  jeton: string;
  nom: string;
  avatar: number;
  bot: boolean;
  /** Nombre d'onglets ouverts par cette personne. */
  liens: number;
  absentDepuis: number | null;
  relaisForce: boolean;
}

export type OrdreHote =
  | { type: 'config'; config: unknown }
  | { type: 'lancer' }
  | { type: 'suite' }
  | { type: 'robot' }
  | { type: 'retirer'; id: string }
  | { type: 'relais'; id: string; actif: boolean }
  | { type: 'hote'; id: string }
  | { type: 'deplacer'; id: string; pas: number }
  | { type: 'arreter' };

const NOMS_ROBOTS = ['Harissa', 'Sriracha', 'Tabasco', 'Wasabi', 'Paprika', 'Jalapeño', 'Cayenne', 'Curry'];
const RELAIS_APRES = 90_000;
export const MAX_JOUEURS = 8;

const refuser = (t: string): never => { throw new ActionRefusee(t); };

export class Salon {
  config: Config = configParDefaut('classique');
  partie: Partie | null = null;
  membres: Membre[] = [];
  hote: string | null = null;
  adresses: Adresse[] = [];
  /** Appelé après chaque changement d'état. */
  auChangement: () => void = () => {};

  private readonly catalogue: Catalogue;
  private readonly vitesse: number;
  private minuteurs: NodeJS.Timeout[] = [];

  constructor(catalogue: Catalogue, vitesse = 1) {
    this.catalogue = catalogue;
    this.vitesse = vitesse;
  }

  // ————————————————————————————————————————————— membres

  parJeton(jeton: unknown) { return typeof jeton === 'string' ? this.membres.find((m) => m.jeton === jeton) ?? null : null; }

  private nomLibre(brut: unknown, sauf?: string) {
    const nom = String(brut ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e<>]/g, '').replace(/\s+/g, ' ').trim();
    const court = [...nom].slice(0, 14).join('') || refuser('Choisis un prénom.');
    const pris = new Set(this.membres.filter((m) => m.id !== sauf).map((m) => m.nom.toLowerCase()));
    if (!pris.has(court.toLowerCase())) return court;
    for (let i = 2; ; i++) {
      const essai = `${[...court].slice(0, 12).join('')} ${i}`;
      if (!pris.has(essai.toLowerCase())) return essai;
    }
  }

  private avatarLibre(voulu: unknown, sauf?: string) {
    const v = Number.isInteger(voulu) ? Math.abs(voulu as number) % MAX_JOUEURS : 0;
    const pris = new Set(this.membres.filter((m) => m.id !== sauf).map((m) => m.avatar));
    for (let i = 0; i < MAX_JOUEURS; i++) if (!pris.has((v + i) % MAX_JOUEURS)) return (v + i) % MAX_JOUEURS;
    return v;
  }

  rejoindre(nom: unknown, avatar: unknown): Membre {
    if (this.membres.length >= MAX_JOUEURS) {
      const robot = this.partie ? undefined : this.membres.find((m) => m.bot);
      if (!robot) refuser('La table est complète : 8 personnes maximum.');
      this.membres = this.membres.filter((m) => m !== robot);
    }
    const m: Membre = {
      id: randomBytes(5).toString('hex'), jeton: randomBytes(18).toString('base64url'),
      nom: this.nomLibre(nom), avatar: this.avatarLibre(avatar), bot: false, liens: 0, absentDepuis: null, relaisForce: false,
    };
    this.membres.push(m);
    if (!this.hote) this.hote = m.id;
    this.changer();
    return m;
  }

  modifierProfil(id: string, nom: unknown, avatar: unknown) {
    const m = this.membres.find((x) => x.id === id) ?? refuser('Tu n’es plus à la table.');
    if (this.partie) refuser('Le profil se change entre deux parties.');
    m.nom = this.nomLibre(nom, id);
    m.avatar = this.avatarLibre(avatar, id);
    this.changer();
  }

  connecter(m: Membre) {
    m.liens++;
    m.absentDepuis = null;
    m.relaisForce = false;
    this.changer();
  }

  deconnecter(m: Membre) {
    m.liens = Math.max(0, m.liens - 1);
    if (m.liens === 0) m.absentDepuis = Date.now();
    this.changer();
  }

  quitter(id: string) {
    if (this.partie?.joueurs.some((j) => j.id === id) && this.partie.phase !== 'partie_finie') {
      refuser('La partie est en cours : l’hôte peut confier ta place à un robot.');
    }
    this.oublier(id);
  }

  private oublier(id: string) {
    this.membres = this.membres.filter((m) => m.id !== id);
    if (this.hote === id) this.hote = this.membres.find((m) => !m.bot && m.liens > 0)?.id ?? this.membres.find((m) => !m.bot)?.id ?? null;
    this.changer();
  }

  // ————————————————————————————————————————————— hôte

  ordonner(o: OrdreHote) {
    const enCours = this.partie !== null && this.partie.phase !== 'partie_finie';
    switch (o.type) {
      case 'config':
        if (enCours) refuser('Les réglages se changent entre deux parties.');
        this.config = fusionnerConfig(this.config, o.config);
        break;
      case 'lancer': {
        if (enCours) refuser('Une partie est déjà en cours.');
        // Les absents ne bloquent pas la revanche.
        this.membres = this.membres.filter((m) => m.bot || m.liens > 0 || m.id === this.hote);
        if (this.membres.length < 2) refuser('Il faut au moins 2 personnes (ou un robot).');
        if (!composerPioche(this.config, this.catalogue.missions).length) refuser('Garde au moins une mission.');
        this.partie = new Partie(this.membres.map(({ id, nom, avatar, bot }) => ({ id, nom, avatar, bot })), { ...this.config }, this.catalogue);
        break;
      }
      case 'suite':
        this.partie?.avancer();
        break;
      case 'robot': {
        if (enCours) refuser('Les robots s’ajoutent entre deux parties.');
        if (this.membres.length >= MAX_JOUEURS) refuser('La table est complète.');
        const libre = NOMS_ROBOTS.find((n) => !this.membres.some((m) => m.nom === n)) ?? 'Robot';
        this.membres.push({
          id: randomBytes(5).toString('hex'), jeton: randomBytes(18).toString('base64url'), nom: libre,
          avatar: this.avatarLibre(this.membres.length), bot: true, liens: 1, absentDepuis: null, relaisForce: false,
        });
        break;
      }
      case 'retirer':
        if (enCours && this.partie!.joueurs.some((j) => j.id === o.id)) refuser('En pleine partie, confie plutôt sa place à un robot.');
        this.oublier(o.id);
        return;
      case 'relais': {
        const m = this.membres.find((x) => x.id === o.id) ?? refuser('Personne inconnue.');
        m.relaisForce = o.actif === true;
        break;
      }
      case 'hote':
        if (this.membres.some((m) => m.id === o.id && !m.bot)) this.hote = o.id;
        break;
      case 'deplacer': {
        if (enCours) refuser('Les places se changent entre deux parties.');
        const i = this.membres.findIndex((m) => m.id === o.id);
        const j = i + (o.pas < 0 ? -1 : 1);
        if (i >= 0 && j >= 0 && j < this.membres.length) [this.membres[i], this.membres[j]] = [this.membres[j], this.membres[i]];
        break;
      }
      case 'arreter':
        this.partie = null;
        break;
      default:
        refuser('Commande inconnue.');
    }
    this.changer();
  }

  // ————————————————————————————————————————————— jeu

  agir(id: string, action: Action) {
    if (!this.partie) refuser('Aucune partie en cours.');
    if (!this.partie!.joueurs.some((j) => j.id === id)) refuser('Tu entreras à la prochaine partie.');
    this.partie!.agir(id, action, this.presents());
    this.changer();
  }

  private enRelais(m: Membre) {
    return m.bot || m.relaisForce || (m.absentDepuis !== null && Date.now() - m.absentDepuis >= RELAIS_APRES);
  }

  /** Les absents et les robots ne retardent pas les écrans « Prêt ». */
  private presents(): Set<string> {
    return new Set(this.membres.filter((m) => m.liens > 0 && !this.enRelais(m)).map((m) => m.id));
  }

  private changer() {
    for (const t of this.minuteurs) clearTimeout(t);
    this.minuteurs = [];
    this.planifier();
    this.auChangement();
  }

  private planifier() {
    const p = this.partie;
    if (!p) return;
    const humains = this.membres.filter((m) => !m.bot);
    // Plus aucun téléphone connecté (pause apéro) : tout attend, les robots ne finissent pas la partie sans vous.
    if (humains.length && !humains.some((m) => m.liens > 0)) return;
    const etape = p.etape;
    const dans = (ms: number, f: () => void) => this.minuteurs.push(setTimeout(() => {
      if (this.partie !== p) return;
      try { f(); } catch (e) { if (!(e instanceof ActionRefusee)) console.error(e); }
      this.changer();
    }, ms * this.vitesse));

    const delai = p.minuterie();
    if (delai !== null) {
      // Le compte à rebours survit aux changements qui ne font pas avancer le jeu (connexion, « Prêt »…).
      if (this.echeance?.etape !== etape || this.echeance.partie !== p) this.echeance = { partie: p, etape, fin: Date.now() + delai * this.vitesse };
      dans(Math.max(0, this.echeance.fin - Date.now()) / this.vitesse, () => { if (p.etape === etape) p.avancer(); });
    }

    const attendus = p.attendus();
    if (p.phase === 'mission' || p.phase === 'manche_finie') {
      const presents = this.presents();
      // Que des robots et des absents : on avance tout seul pour ne pas rester bloqué.
      if (!attendus.some((id) => presents.has(id))) dans(4000, () => { if (p.etape === etape) p.avancer(); });
      return;
    }
    for (const id of attendus) {
      const m = this.membres.find((x) => x.id === id);
      const jouerRobot = () => {
        const action = choisirAction(p.vue(id));
        if (action) p.agir(id, action, this.presents());
      };
      if (!m) dans(500, jouerRobot);
      else if (this.enRelais(m)) { dans(p.phase === 'saboteur' ? 2500 : 700 + Math.random() * 900, jouerRobot); if (p.attendus().length === 1) break; }
      else if (m.absentDepuis !== null) dans((RELAIS_APRES - (Date.now() - m.absentDepuis)) / this.vitesse + 50, () => {});
    }
  }
  private echeance: { partie: Partie; etape: number; fin: number } | null = null;

  // ————————————————————————————————————————————— vues

  vue(membre: Membre | null, estTable: boolean, peutCommander: boolean): VueSalon {
    const enJeu = this.partie?.joueurs.some((j) => j.id === membre?.id) ?? false;
    const base = this.partie?.vue(enJeu ? membre!.id : null) ?? {
      phase: 'lobby' as const, config: this.config, manche: null, moi: null, gagnants: [], evenements: [],
      speciales: this.catalogue.speciales,
      joueurs: this.membres.map((m): JoueurVue => ({
        id: m.id, nom: m.nom, avatar: m.avatar, bot: m.bot, connecte: true, relais: false, pilis: 0, pari: null, aParie: false,
        plis: 0, nbCartes: 0, cartesVisibles: null, attendu: false, pret: false,
      })),
    };
    const joueurs = base.joueurs.map((j) => {
      const m = this.membres.find((x) => x.id === j.id);
      return { ...j, connecte: m ? m.liens > 0 : false, relais: !j.bot && (!m || this.enRelais(m)) };
    });
    const spectateurs = this.partie
      ? this.membres.filter((m) => !this.partie!.joueurs.some((j) => j.id === m.id)).map(({ id, nom, avatar }) => ({ id, nom, avatar })) : [];
    return {
      ...base,
      // Hors partie, les écrans affichent les réglages de la prochaine.
      config: this.partie && this.partie.phase !== 'partie_finie' ? base.config : this.config,
      joueurs, spectateurs,
      monId: membre?.id ?? null,
      hote: this.hote,
      jeSuisHote: peutCommander,
      jeSuisSpectateur: !!membre && !!this.partie && !enJeu,
      resteMs: this.partie && this.echeance?.partie === this.partie && this.echeance.etape === this.partie.etape
        ? Math.max(0, this.echeance.fin - Date.now()) : null,
      adresses: estTable || peutCommander ? this.adresses : [],
      missionsCatalogue: peutCommander
        ? this.catalogue.missions.map((m) => ({ id: m.id, nom: m.nom, boite: m.boite, source: m.source, texte: m.texte, exemplaires: m.variantes.length }))
        : [],
    };
  }
}
