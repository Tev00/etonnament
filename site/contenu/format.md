---
# ════════════════════════════════════════════════════════════════════
#  LE FORMAT  →  https://etonnamment.fr/le-format/
#
#  Une seule section : le déroulé d'une soirée, étape par étape.
#  Un clic sur une étape affiche son illustration à côté (en dessous sur mobile).
#
#  Types d'illustration possibles (ligne « type ») :
#   - photo      : une image (src: chemin dans le dépôt, ex. assets/events/…/02.jpg)
#   - quiz       : un téléphone qui affiche une question du Pol' quiz
#   - vote       : un téléphone qui vote + le résultat en sable sur grand écran
#                  (proposition: id de l'onglet Propositions ; ecran: capture
#                  d'écran de l'app à mettre dans le téléphone, vide = maquette)
#   - resultat   : le résultat en sable d'une proposition (proposition: id)
#   - thermometre: le thermomètre avant / après (nombres réglés dans accueil.md)
#  « legende » s'affiche sous l'illustration.
# ════════════════════════════════════════════════════════════════════

titre_onglet: Le format — Étonnamment d'accord
description: Comment se déroule une soirée Étonnamment d'accord, le banquet des désaccords, de l'arrivée au vote.

surtitre: La méthode
titre: Comment ?
sous_titre: "Le banquet des désaccords : partout le même déroulé"
accroche: 2h30 pour solutionner, ensemble
consigne: Cliquez sur une étape pour la voir en images.

# couleur de la pastille : bleu, sable, terre, petrole
etapes:
  - titre: Ce qu'on a vécu
    texte: "On se découvre à travers nos histoires : chacun raconte, la tablée écoute, sans débattre."
    etiquette: faire société
    couleur: bleu
    illustration:
      type: photo
      src: assets/events/2026-12-05-rochefort/02.jpg
      legende: "Rochefort, 5 décembre 2026. Chaque tablée réunit des personnes qui ne pensent pas pareil."

  - titre: Le Pol' quiz
    texte: On cherche ensemble la bonne réponse, tablée contre tablée.
    etiquette: faire société
    couleur: sable
    illustration:
      type: quiz
      categorie: Avoir un toit et le garder
      question: Parmi les personnes sans domicile, combien ont un emploi ?
      reponses:
        - Une sur 4
        - Une sur 8
        - Une sur 15
        - Une sur 40
      choisie: 1
      legende: "Une question du Pol' quiz de Lille. La bonne réponse : une sur 4."

  - titre: Oui, et... / Oui, mais...
    texte: On construit un constat commun, puis on améliore nos propositions grâce aux objections.
    etiquette: faire politique
    couleur: terre
    illustration:
      type: photo
      src: assets/events/2026-12-05-rochefort/03.jpg
      legende: Les tablées écrivent leur proposition, puis la reprennent à partir des objections.

  - titre: Le vote
    texte: "Toute la salle vote : on voit ce qui rassemble et ce qui divise."
    etiquette: faire politique
    couleur: petrole
    illustration:
      type: vote
      proposition: 2026-12-05-rochefort-p1
      ecran: ""
      legende: Chacun vote sur son téléphone ; le résultat tombe en direct sur grand écran. Une poignée de sable = une personne.

  - titre: Non, mais...
    texte: Si le temps le permet, la salle améliore l'idée qui divise le plus.
    etiquette: faire politique
    couleur: terre
    illustration:
      type: resultat
      proposition: 2026-12-05-rochefort-p7
      legende: La proposition qui a le plus divisé à Rochefort. C'est elle que la salle retravaille.

fin:
  titre: Et à la fin
  texte: On mesure ensemble ce qui a changé dans notre regard sur ceux qui pensent autrement.
  etiquette: mesure
  illustration:
    type: thermometre
    legende: Même question à l'arrivée et en partant.

etiquettes:
  - Quiz entre tablées
  - Tablées mélangées
  - Propositions votées
---
