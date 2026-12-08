# Programmation en direct depuis Google Sheets

La section **Programmation** (frise + carte) de etonnamment.fr se met à jour
depuis un Google Sheet, sans redéploiement. Les événements écrits dans
`site/index.html` restent le **plan B** : affichés d'emblée, et conservés si le
Sheet est injoignable ou vide.

## Mise en place (une fois)
1. Créer un Google Sheet, première ligne = en-têtes ci-dessous.
2. Fichier → Partager → **Publier sur le Web** → onglet concerné → format **CSV** → Publier.
3. Copier le lien et le coller dans `EVENTS_SHEET_CSV` (`site/index.html`), puis déployer une fois.
   (Le lien ne donne accès qu'en lecture à cet onglet ; ne rien y mettre de privé.)

## Colonnes
| colonne | obligatoire | rôle |
|---|---|---|
| `date` | oui | `AAAA-MM-JJ` ou `JJ/MM/AAAA`. Sert à l'ordre, au « passé » (coche verte) et au « prochain » (halo). |
| `affichage` | non | Libellé affiché (« Mi décembre 2026 »). Défaut : la date en toutes lettres (« 10 septembre 2026 »). |
| `ville` | oui | Placée sur la carte (≈50 villes connues). Sinon renseigner `lat` et `lon`. |
| `titre` | non | Titre en gras dans la carte. Défaut : la ville. |
| `description` | non | Texte ; un retour à la ligne = un paragraphe. |
| `lien` | non | Bouton « En savoir plus » (https://…). |
| `images` | non | URLs ou `assets/…` séparées par `\|` ou un espace (carrousel). |
| `publie` | non | `non` pour masquer sans supprimer la ligne. |
| `lat`, `lon` | non | Pour une ville absente de la liste (ex. 47.22 / -1.55). |

## À savoir
- La ligne d'en-têtes peut se trouver n'importe où (titre au-dessus, colonne vide à gauche) : le site cherche la première ligne contenant « Date » et « Ville ».
- Fraîcheur : Google met le CSV en cache ~5 min ; la page le relit toutes les 2 min (et au retour sur l'onglet).
- Maximum 16 événements ; ils occupent, dans l'ordre des dates, les emplacements de la frise (8 mesurés à la main sur le dessin, les suivants prolongent vers la droite).
- Une ligne sans date valide ou sans ville est ignorée ; un Sheet vide ne remplace rien.
