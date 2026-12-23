#!/bin/bash
# Lanceur Mac et Linux : double-clic sur Mac, ou « bash Lancer-PiliPili.command ».
cd "$(dirname "$0")" || exit 1

fin() { echo; read -r -p "  Appuie sur Entrée pour fermer." _; exit "${1:-0}"; }

NODE=""
if command -v node >/dev/null 2>&1 && node -e 'process.exit(Number(process.versions.node.split(".")[0])>=20?0:1)' 2>/dev/null; then
  NODE="$(command -v node)"
elif [ -x runtime/bin/node ]; then
  NODE="$PWD/runtime/bin/node"
else
  VERSION=v22.24.0
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64)  CIBLE=darwin-arm64; SOMME=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b ;;
    Darwin-x86_64) CIBLE=darwin-x64;   SOMME=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741 ;;
    Linux-x86_64)  CIBLE=linux-x64;    SOMME=041b90ba23e6cdf953295aa9eb437e4eba1e161eb492d52b63c1860ae428a463 ;;
    *) echo "  Installe Node.js LTS depuis https://nodejs.org puis relance."; fin 1 ;;
  esac
  echo
  echo "  Première fois sur cet ordinateur : téléchargement du moteur Node.js (environ 50 Mo)…"
  mkdir -p runtime
  ARCHIVE=runtime/node.tar.gz
  if ! curl -fL# "https://nodejs.org/dist/$VERSION/node-$VERSION-$CIBLE.tar.gz" -o "$ARCHIVE"; then
    echo "  Téléchargement impossible. Vérifie internet et relance."; fin 1
  fi
  RECU="$( (shasum -a 256 "$ARCHIVE" 2>/dev/null || sha256sum "$ARCHIVE") | cut -d' ' -f1)"
  if [ "$RECU" != "$SOMME" ]; then rm -f "$ARCHIVE"; echo "  Fichier corrompu. Relance pour réessayer."; fin 1; fi
  tar -xzf "$ARCHIVE" -C runtime --strip-components 1 && rm -f "$ARCHIVE"
  NODE="$PWD/runtime/bin/node"
fi

if [ ! -f dist/serveur.cjs ]; then
  echo "  Construction du jeu (1 à 2 minutes, une seule fois)…"
  export PATH="$(dirname "$NODE"):$PATH"
  { npm install --no-fund --no-audit && npm run build; } || { echo "  La construction a échoué."; fin 1; }
fi

"$NODE" dist/serveur.cjs
echo "  Le jeu est arrêté."
fin
