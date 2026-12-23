import assert from 'node:assert/strict';
import { choisirAction } from '../partage/bot.ts';
import { configParDefaut } from '../partage/config.ts';
import { compatibles, Partie } from '../partage/moteur.ts';
import type { Carte, Mode, VuePartie } from '../partage/types.ts';
import { catalogue, graine, joueurs } from './outils.ts';

/** Ce que chaque siège a légitimement le droit de voir, recalculé ici indépendamment du moteur. */
function verifierSecret(p: Partie) {
  const m = p.manche;
  const vision = m.effets.vision;
  for (const spectateur of [null, ...p.joueurs.map((j) => j.id)]) {
    const vue: VuePartie = p.vue(spectateur);
    const vus = new Map<string, Set<string>>();
    for (const j of vue.joueurs) if (j.cartesVisibles) vus.set(j.id, new Set(j.cartesVisibles.filter((c) => c.type !== 'cachee').map((c) => c.uid)));
    if (vue.moi) vus.set(vue.moi.id, new Set(vue.moi.main.filter((c) => c.type !== 'cachee').map((c) => c.uid)));
    for (const j of p.joueurs) {
      const visibles = [...(vus.get(j.id) ?? [])];
      const aMoi = j.id === spectateur;
      if (vision === 'ouverte') continue;
      if (spectateur === null) assert.equal(visibles.length, 0, 'la table ne voit aucune main');
      else if (vision === 'aveugle') assert.equal(visibles.length, 0);
      else if (vision === 'front') { if (aMoi) assert.equal(visibles.length, 0); }
      else if (vision === 'front_avant_pari') {
        if (aMoi && !m.ontParie.includes(j.id)) assert.equal(visibles.length, 0);
        if (!aMoi && m.parisTermines) assert.equal(visibles.length, 0);
      } else if (!aMoi) assert.equal(visibles.length, 0);
      if (aMoi && vision === 'aveugle_pari' && !m.ontParie.includes(j.id)) assert.equal(visibles.length, 0);
      const mysteres = m.mains[j.id].filter((c) => c.mystere).map((c) => c.uid);
      assert.ok(mysteres.every((u) => !visibles.includes(u)), 'carte mystère dévoilée');
    }
    // Aucune carte secrète ne doit traîner ailleurs dans le message réseau.
    const brut = JSON.stringify(vue);
    for (const j of p.joueurs) {
      for (const c of m.mains[j.id]) {
        if (vus.get(j.id)?.has(c.uid)) continue;
        const trace = c.type === 'nombre' ? `"uid":"${c.uid}","valeur"` : `"type":"${c.type}","uid":"${c.uid}"`;
        assert.ok(!brut.includes(trace) && !brut.includes(`"valeur":${(c as { valeur?: number }).valeur ?? 'x'},"uid":"${c.uid}"`), 'fuite dans la vue');
      }
      if (spectateur !== null && spectateur !== j.id && m.enPrecision[j.id]) {
        assert.ok(!brut.includes(`"${m.enPrecision[j.id].uid}"`), 'carte en attente dévoilée');
      }
    }
  }
}

export function derouler(mode: Mode, n: number, g: number, options: object = {}) {
  const alea = graine(g);
  const p = new Partie(joueurs(n), { ...configParDefaut(mode), soireePimentee: true, manchesMax: 40, ...options }, catalogue, alea);
  const vues = new Set<string>();
  let garde = 0;
  while (p.phase !== 'partie_finie') {
    assert.ok(++garde < 20000, 'partie bloquée');
    if (p.phase !== 'saboteur' && p.phase !== 'mission') {
      const m = p.manche;
      m.missions.forEach((x) => vues.add(x.id));
      const enJeu: Carte[] = [...Object.values(m.mains).flat(), ...m.joues.map((j) => j.carte), ...Object.values(m.enPrecision)];
      assert.equal(new Set(enJeu.map((c) => c.uid)).size, enJeu.length, 'carte dupliquée');
      const valeurs = enJeu.flatMap((c) => (c.type === 'nombre' ? [c.valeur] : []));
      assert.equal(new Set(valeurs).size, valeurs.length, 'numéro en double');
      if (m.missions.length === 2) assert.ok(compatibles(m.missions[0], m.missions[1]));
      if (m.scores) {
        const plis = Object.values(m.plis).reduce((a, b) => a + b, 0);
        assert.ok(plis <= p.vue(null).manche!.totalPlis, 'trop de plis');
        assert.ok(p.joueurs.every((j) => j.pilis >= 0));
      }
    }
    if (garde % 3 === 0) verifierSecret(p);
    const attendus = p.attendus();
    if (!attendus.length) { p.avancer(); continue; }
    const id = attendus[Math.floor(alea() * attendus.length)];
    const action = choisirAction(p.vue(id), alea);
    assert.ok(action, `le robot ne sait pas quoi faire en phase ${p.phase}`);
    p.agir(id, action!);
  }
  assert.ok(p.gagnants.length >= 1);
  return { vues, manches: p.manche.numero };
}

/** 280 parties complètes (2 à 8 joueurs) ; vérifie aussi que chaque mission du mode a été jouée. */
export function simulerMode(mode: Mode) {
  const vues = new Set<string>();
  let total = 0, nb = 0;
  for (let n = 2; n <= 8; n++) {
    for (let g = 0; g < 40; g++) {
      const r = derouler(mode, n, n * 1000 + g, g % 4 === 0 ? { cumul: 'auto', egalite: 'dernier', sommeInterdite: false } : {});
      r.vues.forEach((v) => vues.add(v));
      total += r.manches; nb++;
    }
  }
  const attendues = catalogue.missions.filter((m) => mode === 'fusion' || m.boite === mode).map((m) => m.id);
  assert.deepEqual(attendues.filter((id) => !vues.has(id)), [], 'missions jamais jouées');
  console.log(`   ${mode} : ${nb} parties, ${(total / nb).toFixed(1)} manches en moyenne`);
}
