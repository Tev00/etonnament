# Site etonnamment.fr — où modifier quoi

Le site est construit par [Eleventy](https://www.11ty.dev/) à partir de deux sources :

| Quoi | Où | Publié quand |
|---|---|---|
| **Textes** (titres, paragraphes, boutons, menus) | `site/contenu/*.md`, dans VS Code | au `git push` |
| **Données** (rencontres, propositions et votes, chiffres, équipe, organisations, partenaires) | le Google Sheet « Étonnamment d'accord — données du site » | automatiquement, ~10 min après la dernière modification |

La mise en page (gabarits, CSS, JS) est dans `site/src/`, `site/css/` et `site/js/` : on n'y touche que pour changer l'apparence.

## Textes : `site/contenu/`

Un fichier par page :

| Fichier | Page |
|---|---|
| `accueil.md` | Accueil |
| `rencontres.md` | Les rencontres (liste) |
| `format.md` | Le format |
| `resultats.md` | Les résultats |
| `qui-sommes-nous.md` | Qui sommes-nous |
| `contact.md` | Contact (formulaire) |
| `commun.md` | Menu, bandeau « Nous contacter », pied de page (toutes les pages) |
| `rencontres/<id>.md` | Récit d'une soirée, affiché sur sa page (copier `_exemple.md`) |

Chaque fichier a deux parties :

```markdown
---
titre: Le format            ← « front matter » : textes courts, un par ligne
chapo: Trois heures pour…
---

Le corps du texte en Markdown : **gras**, *italique*, [lien](https://…), listes…
```

Règles du front matter (YAML) :
- Une ligne qui contient « : » doit être entre guillemets : `texte: "Pourquoi : parce que…"`.
- Garder l'indentation (deux espaces) des listes.
- En cas d'erreur, la construction s'arrête et dit quel fichier et quelle ligne corriger. Netlify garde alors l'ancienne version en ligne.

La typographie française (espaces insécables avant `: ; ! ?`, apostrophes courbes) est ajoutée automatiquement.

## Données : le Google Sheet

Lire l'onglet « Mode d'emploi » du classeur. L'essentiel :
- **Une ligne n'apparaît sur le site que si sa colonne `publie` vaut `oui`.**
- Ne pas renommer les onglets ni les en-têtes. Ajouter des colonnes est sans risque.
- `id` d'une rencontre = l'adresse de sa page (`/rencontres/2026-12-05-rochefort/`). Ne plus le changer une fois publié.
- `texte_original` et `note` ne sont jamais affichés. Mais toute personne qui a le lien du classeur peut lire toutes les lignes, publiées ou non.

Le site lit le classeur via son lien d'export `.xlsx`, rangé dans la variable Netlify `CLASSEUR_XLSX` (pas dans le dépôt, qui est public) :

```
https://docs.google.com/spreadsheets/d/<ID>/export?format=xlsx
```

Le classeur doit être partagé en « Toute personne disposant du lien : lecteur ». Sans variable, le site utilise les CSV de départ de `site/donnees/initiales/`.

### Publication automatique

Le script `site/outils/apps-script.gs` s'installe dans le Sheet (Extensions › Apps Script ; instructions en tête du fichier). Il ajoute un menu **Site › Publier maintenant** et reconstruit le site tout seul après une modification, et chaque nuit.

## Après une soirée

Avant de remettre l'app à zéro :

```bash
site/outils/exporter-soiree.sh 2027-01-20-le-mans 2027-01-20
```

Lit la base de l'app en lecture seule et écrit dans `backups/` (non versionné) :
- l'export complet ;
- `…-propositions.csv` et `…-chiffres.csv`, aux colonnes des onglets du Sheet, avec `publie = non`.

Relire, reformuler si besoin, coller dans le Sheet, passer `publie` à `oui`.

## Vérifier et prévisualiser

```bash
cd site
npm install          # une seule fois
npm run verifier     # ce qui sera publié + avertissements (ligne de Sheet à corriger…)
npm start            # aperçu sur http://localhost:8080, rechargé à chaque modification
```

Pour prévisualiser avec le vrai Sheet : `CLASSEUR_XLSX='https://docs.google.com/…/export?format=xlsx' npm start`.

## Photos des soirées

Inchangé : `add-event-media.py` à la racine du dépôt range les photos dans `site/assets/events/<id>/` et met à jour `events-media.json`. La première photo sert de couverture (carte, page de la soirée, aperçu des partages).
