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
| `lien` | non | Bouton « S'inscrire » (https://…). |
| `images` | non | Événement passé : photos **et vidéos** (`.mp4`, `.webm`) — URLs ou `assets/…` séparées par `\|` ou un espace. Elles forment une pile de polaroïds (un clic = la suivante, ou lecture si c'est une vidéo). Sans média, un événement passé garde la fiche texte. |
| `publie` | non | `non` pour masquer sans supprimer la ligne. |
| `heure` | non | Événement à venir : heure (« 19h00 »), affichée dans la fiche. |
| `lieu` | non | Événement à venir : adresse / nom du lieu. Défaut : la ville. |
| `logo` | non | Événement à venir : logo de l'organisation partenaire qui accueille (URL ou `assets/…`). |
| `partenaire` | non | Nom de cette organisation (légende et texte alternatif du logo). |
| `lat`, `lon` | non | Pour une ville absente de la liste (ex. 47.22 / -1.55). |

## À savoir
- La ligne d'en-têtes peut se trouver n'importe où (titre au-dessus, colonne vide à gauche) : le site cherche la première ligne contenant « Date » et « Ville ».
- Fraîcheur : Google met le CSV en cache ~5 min ; la page le relit toutes les 2 min (et au retour sur l'onglet).
- Maximum 16 événements ; ils occupent, dans l'ordre des dates, les emplacements de la frise (8 mesurés à la main sur le dessin, les suivants prolongent vers la droite).
- Une ligne sans date valide ou sans ville est ignorée ; un Sheet vide ne remplace rien.

## Deux fiches
- **À venir** : fiche texte structurée (date, heure, lieu, logo du partenaire d'accueil).
- **Passé** avec photos/vidéos : pile de polaroïds, chacun au format de sa photo.

## Photos, vidéos et logos par événement (dossier `event-media/`)
1. Déposer les fichiers bruts dans `event-media/AAAA-MM-JJ-ville/` (ordre alphabétique = ordre de la pile ; une image dont le nom contient « partner » (ex. `Partner.png`) est l'image du partenaire : elle n'apparaît que sur la fiche des événements à venir).
2. `python3 add-event-media.py` : réduit les photos (1400 px, sans GPS), compresse les vidéos (avconvert), écrit `site/assets/events/<dossier>/` et `events-media.json`.
3. Commit + push `site/assets/events/` : le site rattache tout seul les médias à l'événement de même clé (`date-ville`, ou la colonne `Id` du Sheet si elle existe). Des images saisies dans la colonne `Images` du Sheet l'emportent.
