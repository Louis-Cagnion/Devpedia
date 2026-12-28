/*
 * The one table of the colours, icon names and groups of the categories and subjects, keyed by
 * the identifiers of structure/struct.json. A category page shows the groups; categories with
 * fewer than 4 subjects have none. tests/category-identity.test.js names what is missing.
 */

// Colour of a category with no entry below: the value of --text-muted.
export const UNKNOWN_COLOR = "#c3bba9";

export const CATEGORIES = {
    "fondamentaux": {
        color: "#fcae9c",
        icon: "graduation-cap",
        groups: [
            { id: "premiers-pas", subjects: ["bases-de-l-informatique"] },
            { id: "calcul-et-image", subjects: ["algorithmes", "mathematiques", "graphisme"] },
        ],
    },
    "langages": {
        color: "#009c12",
        icon: "code-xml",
        groups: [
            { id: "generalistes", subjects: ["c", "cpp", "php", "python"] },
            { id: "web", subjects: ["javascript", "html", "css"] },
            { id: "ligne-de-commande", subjects: ["bash", "zsh", "powershell"] },
            { id: "autres", subjects: ["ocaml", "domain-specific-languages-dsl", "xml"] },
        ],
    },
    "qualite-performance-et-outils": { color: "#36f6fc", icon: "settings" },
    "donnees": {
        color: "#cc48a8",
        icon: "database",
        groups: [
            {
                id: "representer-et-stocker",
                subjects: ["bases-de-donnees", "representation-des-donnees"],
            },
            {
                id: "analyser-et-extraire",
                subjects: ["data-science", "traitement-de-documents"],
            },
        ],
    },
    "tests": { color: "#36d872", icon: "square-check" },
    "infrastructure-devops": {
        color: "#de4212",
        icon: "cloud",
        groups: [
            {
                id: "systemes-et-serveurs",
                subjects: [
                    "administration-systeme",
                    "systemes-d-exploitation",
                    "serveurs-web",
                ],
            },
            { id: "conteneurs-et-livraison", subjects: ["docker", "kubernetes", "ci-cd"] },
            {
                id: "services-et-echelle",
                subjects: [
                    "infrastructure",
                    "automatisation",
                    "conception-a-grande-echelle",
                ],
            },
        ],
    },
    "reseau": {
        color: "#84b4fc",
        icon: "network",
        groups: [
            {
                id: "comprendre-le-reseau",
                subjects: [
                    "bases-et-reseau-local",
                    "ip-et-trajet-des-paquets",
                    "transport-et-programmation-reseau",
                    "services-reseau",
                ],
            },
            {
                id: "utiliser-et-exploiter",
                subjects: [
                    "web-et-api-reseau",
                    "acces-distant-et-transferts",
                    "reseaux-en-production",
                    "diagnostic-et-performances",
                ],
            },
        ],
    },
    "securite": {
        color: "#f0de00",
        icon: "shield",
        groups: [
            {
                id: "protection-et-attaque",
                subjects: ["cybersecurite", "securite-offensive"],
            },
            {
                id: "identite-et-acces",
                subjects: [
                    "fondamentaux",
                    "sessions-et-tokens",
                    "delegation-et-federation-didentite",
                    "renforcer-lauthentification",
                ],
            },
        ],
    },
    "ia": {
        color: "#1290a2",
        icon: "brain",
        groups: [
            {
                id: "apprentissage-et-decision",
                subjects: [
                    "fondamentaux-du-deep-learning",
                    "jeux-et-agents",
                    "modeles-de-decision-structuree",
                ],
            },
            { id: "texte-image-et-voix", subjects: ["nlp-llm", "vision-et-ocr", "voix-ia"] },
            {
                id: "usage-et-production",
                subjects: [
                    "applications-llm",
                    "configuration-de-llms",
                    "production-et-gouvernance",
                ],
            },
        ],
    },
    "ui-ux": { color: "#f68afc", icon: "palette" },
    "blockchain": { color: "#ba9606", icon: "link" },
    "gestion-de-projet-et-organisation": { color: "#7866f0", icon: "clipboard-list" },
};

// "accent" is the second colour of a two-colour logo.
export const SUBJECTS = {
    "fondamentaux/bases-de-l-informatique": { color: "#5bb8e8", icon: "laptop" },
    "fondamentaux/algorithmes": { color: "#a99bf0", icon: "flowchart" },
    "fondamentaux/mathematiques": { color: "#f08a6c", icon: "sigma" },
    "fondamentaux/graphisme": { color: "#6cc46a", icon: "wave-grid" },
    "langages/c": { color: "#35c3d6", icon: "lang-c" },
    "langages/cpp": { color: "#a07fe0", icon: "lang-cpp" },
    "langages/php": { color: "#a9a4e6", icon: "lang-php" },
    "langages/python": { color: "#ffd43b", accent: "#5a9fd4", icon: "lang-python" },
    "langages/javascript": { color: "#f7df1e", icon: "lang-javascript" },
    "langages/html": { color: "#f06a3c", icon: "lang-html" },
    "langages/css": { color: "#4aa3e0", icon: "lang-css" },
    "langages/bash": { color: "#8fb573", icon: "lang-bash" },
    "langages/zsh": { color: "#ef5b6b", icon: "lang-zsh" },
    "langages/powershell": { color: "#6fa8ff", icon: "lang-powershell" },
    "langages/ocaml": { color: "#ee6a1a", icon: "lang-ocaml" },
    "langages/domain-specific-languages-dsl": { color: "#5fcf9a", icon: "lang-dsl" },
    "langages/xml": { color: "#e79bd0", icon: "lang-xml" },
    "qualite-performance-et-outils/qualite-et-architecture-du-code": {
        color: "#5fcfae",
        icon: "blocks",
    },
    "qualite-performance-et-outils/performance": { color: "#e3a93c", icon: "gauge" },
    "qualite-performance-et-outils/git": { color: "#f05c3e", icon: "tech-git" },
    "donnees/bases-de-donnees": { color: "#5bb8e8", icon: "database-search" },
    "donnees/data-science": { color: "#e88bc0", icon: "chart-scatter" },
    "donnees/representation-des-donnees": { color: "#5fcfae", icon: "binary" },
    "donnees/traitement-de-documents": { color: "#c9b48a", icon: "file-search" },
    "infrastructure-devops/infrastructure": { color: "#e88bc0", icon: "server" },
    "infrastructure-devops/docker": { color: "#3fa0f0", icon: "tech-docker" },
    "infrastructure-devops/kubernetes": { color: "#7a9cf5", icon: "tech-kubernetes" },
    "infrastructure-devops/ci-cd": { color: "#d4cf4a", icon: "infinity" },
    "infrastructure-devops/administration-systeme": { color: "#c9b48a", icon: "wrench" },
    "infrastructure-devops/automatisation": { color: "#a99bf0", icon: "gears" },
    "infrastructure-devops/conception-a-grande-echelle": {
        color: "#f08a6c",
        icon: "trending-up",
    },
    "infrastructure-devops/systemes-d-exploitation": { color: "#5fcfae", icon: "app-window" },
    "infrastructure-devops/serveurs-web": { color: "#6cc46a", icon: "globe" },
    "reseau/bases-et-reseau-local": { color: "#84b4fc", icon: "network" },
    "reseau/ip-et-trajet-des-paquets": { color: "#5fd0d8", icon: "locate-fixed" },
    "reseau/transport-et-programmation-reseau": { color: "#c4a8f4", icon: "layers" },
    "reseau/services-reseau": { color: "#9fd46a", icon: "server" },
    "reseau/web-et-api-reseau": { color: "#e3a93c", icon: "globe" },
    "reseau/acces-distant-et-transferts": { color: "#f4a0b4", icon: "key-round" },
    "reseau/reseaux-en-production": { color: "#c9b48a", icon: "cloud" },
    "reseau/diagnostic-et-performances": { color: "#ff9466", icon: "gauge" },
    "securite/cybersecurite": { color: "#f08a6c", icon: "bug" },
    "securite/fondamentaux": { color: "#5bb8e8", icon: "fingerprint" },
    "securite/sessions-et-tokens": { color: "#d4cf4a", icon: "ticket" },
    "securite/delegation-et-federation-didentite": { color: "#a99bf0", icon: "key-round" },
    "securite/renforcer-lauthentification": { color: "#6cc46a", icon: "lock-keyhole" },
    "securite/securite-offensive": { color: "#e88bc0", icon: "crosshair" },
    "ia/fondamentaux-du-deep-learning": { color: "#5fcfae", icon: "brain-circuit" },
    "ia/nlp-llm": { color: "#5bb8e8", icon: "message-square-text" },
    "ia/applications-llm": { color: "#6cc46a", icon: "bot" },
    "ia/configuration-de-llms": { color: "#c9b48a", icon: "sliders-horizontal" },
    "ia/vision-et-ocr": { color: "#e3a93c", icon: "scan-eye" },
    "ia/voix-ia": { color: "#e88bc0", icon: "audio-lines" },
    "ia/production-et-gouvernance": { color: "#a99bf0", icon: "scale" },
    "ia/jeux-et-agents": { color: "#f08a6c", icon: "gamepad-2" },
    "ia/modeles-de-decision-structuree": { color: "#d4cf4a", icon: "split" },
    "gestion-de-projet-et-organisation/organisation-en-entreprise": {
        color: "#e3a93c",
        icon: "users",
    },
    "gestion-de-projet-et-organisation/gestion-de-projet": {
        color: "#d4cf4a",
        icon: "square-kanban",
    },
};
