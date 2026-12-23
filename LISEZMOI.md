# Pili Pili, version maison

Jeu de plis et de paris pour 2 à 8 personnes : un PC (ou une télé) fait la table, chaque téléphone tient une main de cartes. Tout passe par le Wi-Fi de la maison ; aucun compte, rien à installer sur les téléphones.

Adaptation non officielle, pour un usage privé entre amis. Pili Pili est un jeu de Ben & JB édité par ATM Gaming. Les illustrations et les textes d'ici sont originaux.

## Jouer ce soir

1. Sur le PC, **extrais le ZIP** (clic droit, « Extraire tout »).
2. Double-clique sur **Lancer-PiliPili.bat** (Windows) ou **Lancer-PiliPili.command** (Mac).
   - « Windows a protégé votre ordinateur » : *Informations complémentaires*, puis *Exécuter quand même*.
   - Mac, « développeur non identifié » : clic droit sur le fichier, *Ouvrir*.
   - Sans Node.js sur le PC, le lanceur en télécharge une copie portable (une seule fois, il faut internet).
3. Si Windows demande l'accès réseau : coche **Réseaux privés**, puis **Autoriser**.
4. L'écran de table s'ouvre avec un QR code. Les téléphones, **sur le même Wi-Fi**, le scannent.
5. Choisis le mode, puis lance. Garde la fenêtre noire ouverte pendant la partie.

Seul avant l'arrivée des autres ? « Ajouter un robot » permet d'essayer tout de suite.

## Un téléphone n'arrive pas à se connecter ?

| Vérifie | Pourquoi |
|---|---|
| Il est sur le même Wi-Fi, pas en 4G/5G | Le jeu n'existe que sur votre réseau |
| Ce n'est pas le Wi-Fi « invité » de la box | Ces réseaux isolent les appareils entre eux |
| Pare-feu Windows : *Autoriser une application*, Node.js coché en **privé** | Cas le plus fréquent si le premier message a été refusé |
| Paramètres > Réseau : profil **Privé** et non Public | Le profil Public bloque les connexions entrantes |
| VPN coupé sur le PC et sur le téléphone | Un VPN fait sortir du réseau local |
| « Essayer l'autre réseau » sous le QR code | Si le PC a plusieurs cartes réseau |

Solution de secours : partage de connexion d'un téléphone, avec le PC et les autres téléphones connectés dessus.

## Pendant la partie

- **Téléphone éteint ou page fermée** : rouvre la même adresse, tu retrouves ta place et tes cartes. Après 90 secondes d'absence, un robot joue à ta place jusqu'à ton retour.
- **Table sur une autre télé** : ouvre dans son navigateur l'adresse « Table sur une autre télé » affichée dans la fenêtre noire.
- **Icône sur l'écran d'accueil** : menu du navigateur, « Ajouter à l'écran d'accueil ». L'adresse peut changer d'un jour à l'autre avec la box.

## Les trois modes

| | Classique | Extra Spicy | Fusion |
|---|---|---|---|
| Paquet | 1 à 55 + Joker (56) | 51 numéros + 7 spéciales (58) | 55 + Joker + 7 spéciales (63) |
| Missions | 40, une par manche | 28, deux par manche | 84, deux par manche |
| Fin | 7 Pilis | 8 Pilis | 8 Pilis |

Le pack **Soirée pimentée** (gages bon enfant, toujours refusables) et les 16 missions inédites s'activent dans les Réglages.

## Ce qui est officiel, ce qui ne l'est pas

Les livrets complets ne sont pas publiés en texte. Chaque mission porte donc une étiquette :

- **Règle officielle** : l'effet est décrit par des sources publiques. Nos mots, et le nombre de cartes ou d'exemplaires est notre choix.
- **Reconstituée** : seul le nom ou l'idée est connu ; l'effet est notre hypothèse (La triplette, La carte mystère, Le petit détail, Tiki maudit…).
- **Inédite** : inventée pour cette version.

Règles confirmées par des sources publiques : 1 Pili par pli d'écart, dernier parieur contraint, Joker de 0 à 56, fin à 7 Pilis en Classique (Board Game Arena joue à 6) et à 8 en Extra Spicy selon un test (d'autres disent 6). Le Saboteur existe dans Extra Spicy, mais son rôle exact est reconstitué. Vous avez la boîte ? Corrigez les écarts dans `donnees/`.

## Modifier les cartes

Ouvre `donnees/missions.json`, `speciales.json` ou `gages.json` avec un éditeur de texte, enregistre, relance. En cas d'erreur, la fenêtre noire indique le fichier et l'entrée à corriger.

```json
{ "id": "ma-mission", "boite": "maison", "source": "original_inedit",
  "nom": "Ma mission", "texte": "La plus basse gagne, et le dernier pli compte double.",
  "icone": "envers", "variantes": [4, 5],
  "effets": { "gagnant": { "regle": "basse" }, "dernierPliDouble": true } }
```

`variantes` : une entrée par exemplaire dans la pioche, avec le nombre de cartes distribuées. Tous les effets possibles sont décrits dans `partage/types.ts` (interface `Effets`).

## Pour développer

`npm install`, puis `npm run dev` (http://localhost:5173/table), `npm test`, `npm run build`, `npm run types`.
`npm run exe -- win` fabrique `dist-exe/PiliPili.exe`, autonome mais non signé.
`node tests/navigateur.mjs fusion 5 2` joue une partie complète dans de vrais navigateurs (Playwright requis).

- `partage/` : règles du jeu, robots, types (aucune dépendance)
- `serveur/` : salon, réseau, vues masquées (une carte secrète n'est jamais envoyée au mauvais écran)
- `client/` : interface des téléphones et de la table
- `donnees/` : missions, cartes spéciales, gages
