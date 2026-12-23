import type { VueSalon } from '../../../partage/types.ts';
import { Carte } from './Carte.tsx';
import { LIBELLE_SOURCE } from './Mission.tsx';

const Titre = ({ children }: { children: React.ReactNode }) => <h3 className="mt-6 mb-2 font-titre text-[1.125rem] text-soleil">{children}</h3>;

export function Regles({ vue }: { vue: VueSalon }) {
  const { config: c, speciales } = vue;
  return (
    <div className="text-[1.0625rem] leading-relaxed">
      <p>Annonce combien de plis tu vas remporter, puis tiens parole. Trop ou pas assez, chaque pli d'écart te coûte 1 Pili. Qui a le moins de Pilis à la fin gagne.</p>
      <Titre>Une manche</Titre>
      <ol className="list-decimal space-y-2 pl-5">
        <li>Une <b>mission</b> change les règles et fixe le nombre de cartes, de 2 à 7.</li>
        {c.cumul === 'saboteur' && <li>Le <b>Saboteur</b> (qui a le plus de Pilis) choisit une deuxième mission parmi trois.</li>}
        {c.cumul === 'auto' && <li>Une deuxième mission, tirée au hasard, s'ajoute à la première.</li>}
        <li>Chacun <b>parie</b> à son tour.{c.sommeInterdite && ' La dernière personne ne peut pas rendre le total des paris égal au nombre de plis : quelqu’un va forcément se tromper.'}</li>
        <li>Chacun pose une carte. Il n'y a pas de couleur : <b>la plus haute remporte le pli</b>, sauf mission contraire. Qui gagne le pli commence le suivant.</li>
      </ol>
      <Titre>Fin de la partie</Titre>
      <p>Dès que quelqu'un atteint {c.seuil} Pilis{c.manchesMax ? `, ou après ${c.manchesMax} manches` : ''}. En cas d'égalité, la victoire est partagée.</p>
      {c.mode !== 'extra' && <><Titre>Le Joker</Titre><p>Il vaut ce que tu veux, de 0 à 56. Tu l'annonces en le jouant.</p></>}
      {c.mode !== 'classique' && (
        <>
          <Titre>Les cartes spéciales</Titre>
          <ul className="space-y-3">
            {speciales.map((s) => (
              <li key={s.id} className="flex items-center gap-4">
                <Carte carte={{ uid: s.id, type: 'speciale', speciale: s.id }} speciales={speciales} className="w-16 flex-none" />
                <span><b>{s.nom}</b><br />{s.texte} <span className="text-doux">({LIBELLE_SOURCE[s.source].toLowerCase()})</span></span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Titre>D'où viennent ces règles ?</Titre>
      <p>Version maison, non officielle. « Règle officielle » : l'effet est décrit par des sources publiques, avec nos mots. « Reconstituée » : seul le nom ou l'idée est connu, l'effet est notre meilleure hypothèse. « Inédite » : inventée pour cette version.</p>
    </div>
  );
}
