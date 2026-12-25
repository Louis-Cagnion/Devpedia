#!/usr/bin/env bash
# Regenerates structure/struct.json and the graph files, then starts a local server.
set -e

cd "$(dirname "$0")/.."

if command -v node >/dev/null 2>&1; then
    echo "Génération de structure/struct.json à partir de content/..."
    node scripts/generate-struct.js
    if node -e 'import("d3-force").catch(() => process.exit(1))'; then
        echo "Génération du graphe des connaissances..."
        # A chapter not translated yet makes this fail: the server must still start.
        node scripts/generate-graph.js \
            || echo "Graphe des connaissances non régénéré (erreur ci-dessus) : les fichiers" \
                "existants sont conservés." >&2
    else
        echo "Module d3-force non installé (lancer npm install) : les fichiers du graphe" \
            "existants sont conservés." >&2
    fi
else
    echo "Node introuvable : les fichiers de structure/ n'ont pas été régénérés" \
        "(les fichiers existants seront utilisés)." >&2
fi

echo "Démarrage du serveur local sur http://localhost:8000 ..."
python3 -m http.server
