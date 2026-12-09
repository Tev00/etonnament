# event-media — dépôt des photos et vidéos par événement

Un dossier par événement, nommé `AAAA-MM-JJ-ville` (la date et la ville du Google Sheet).
Déposez-y les photos (jpg, png, heic) et vidéos (mp4, webm) **telles quelles** : l'ordre
alphabétique des noms de fichiers = l'ordre dans la pile de polaroïds (01.jpg, 02.jpg…).

Ce dossier n'est PAS publié sur le site (hors de `site/`) et son contenu n'est pas versionné
(voir `.gitignore`) : le script d'ajout (à venir) redimensionne les fichiers, les copie dans
`site/assets/events/<dossier>/` et met à jour la liste lue par le site.

Nouvel événement dans le Sheet → créer le dossier correspondant ici.
