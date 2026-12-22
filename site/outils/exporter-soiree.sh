#!/usr/bin/env bash
#
# Exporte les données de la soirée en cours depuis le serveur de l'app, en lecture seule,
# puis prépare les lignes à coller dans le Google Sheet du site.
#
#   site/outils/exporter-soiree.sh <rencontre-id> <AAAA-MM-JJ>
#   ex. : site/outils/exporter-soiree.sh 2027-01-20-le-mans 2027-01-20
#
# À lancer APRÈS la soirée et AVANT la remise à zéro des données de l'app.
# Écrit dans backups/ (jamais versionné) :
#   backups/<id>-export.json         tout ce que contient la base (participants, votes…)
#   backups/<id>-propositions.csv    à coller dans l'onglet Propositions
#   backups/<id>-chiffres.csv        à coller dans l'onglet Chiffres
# « publie » vaut « non » partout : rien n'apparaît sur le site avant ta relecture.
#
# Prérequis : la même clé SSH que pour deploy-app.sh.

set -euo pipefail

ID="${1:-}"; JOUR="${2:-}"
if [ -z "$ID" ] || ! [[ "$JOUR" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
  echo "Usage : site/outils/exporter-soiree.sh <rencontre-id> <AAAA-MM-JJ>" >&2
  exit 1
fi

DEPLOY_HOST="${DEPLOY_HOST:-deploy@app.etonnamment.fr}"
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../.." && pwd)"
SORTIE="$RACINE/backups"
mkdir -p "$SORTIE"
EXPORT="$SORTIE/$ID-export.json"

if [ -e "$EXPORT" ]; then
  echo "✗ $EXPORT existe déjà. Supprime-le ou choisis un autre identifiant." >&2
  exit 1
fi

DISTANT="/tmp/exporter-soiree-$$.py"
echo "→ Lecture de la base sur $DEPLOY_HOST (lecture seule)…"
scp -q "$ICI/exporter-soiree.py" "$DEPLOY_HOST:$DISTANT"
ssh "$DEPLOY_HOST" "sudo -u pocketbase python3 $DISTANT; rc=\$?; rm -f $DISTANT; exit \$rc" > "$EXPORT"

node -e "const d=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log('  '+['participants','votes','propositions','feedback'].map(k=>d[k].length+' '+k).join(', '))" "$EXPORT"

# La version de questions.js en service : celle du dépôt (à remplacer si elle a changé depuis la soirée).
node "$ICI/resultats-soiree.mjs" "$EXPORT" "$ID" "$JOUR"
echo "✓ Fichiers prêts dans backups/. Relis-les, colle les lignes dans le Sheet, puis passe « publie » à « oui »."
