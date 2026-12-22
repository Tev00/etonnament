---
# ════════════════════════════════════════════════════════════════════
#  PAGE D'ACCUEIL  →  https://etonnamment.fr/
#
#  Le texte sous la deuxième ligne de tirets (---) est le manifeste,
#  affiché sous le logo. Un paragraphe = un bloc séparé par une ligne vide.
#   - « Étonnamment d'accord » y est mis en forme tout seul ;
#   - *entre astérisques* = écriture manuscrite (comme « Et toi ? »).
#
#  Les blocs ci-dessous règlent les autres sections de la page, dans l'ordre.
#  Les chiffres, propositions, dates et logos viennent du Google Sheet.
# ════════════════════════════════════════════════════════════════════

titre_onglet: Étonnamment d'accord
description: Étonnamment d'accord réunit des gens que tout oppose pour écrire et voter ensemble des propositions politiques concrètes, jusqu'aux présidentielles de 2027.
fleche: Découvrir

# Bandeau de chiffres (onglet « Chiffres » du Sheet, lignes où rencontre = toutes)
chiffres:
  titre: Ce qui s'est déjà passé
  texte: Des soirées où des gens qui ne se seraient jamais parlé écrivent ensemble des propositions, puis les votent.
  lien: Voir tous les résultats

# Section « Un impact réel » : le thermomètre avant / après, puis d'autres preuves.
# Les nombres se règlent ici (ils viennent des exports de soirée, voir outils/).
impact:
  titre: Un impact réel
  texte: "À l'arrivée puis en fin de soirée, chacun dit ce qu'il ressent envers les personnes du camp politique qu'il combat. Même question, même échelle : on mesure ce que deux heures et demie à la même table ont changé."
  # Les deux courbes : les personnes qui ont répondu à l'arrivée ET en partant,
  # toutes soirées confondues. Aussi affiché sur les pages Format et Résultats.
  # Pour les recalculer après une nouvelle soirée : npm run impact
  thermometre:
    question: Quel sentiment éprouvez-vous envers les personnes d'un camp politique auquel vous vous opposez ?
    froid: très froid
    chaud: très chaleureux
    avant: { moyenne: 35.2, ecart_type: 18, reponses: 13 }
    apres: { moyenne: 47.5, ecart_type: 29, reponses: 13 }
    unite_reponses: personnes
    avant_libelle: À l'arrivée
    apres_libelle: En partant
    unite: points de chaleur envers l'autre camp, en moyenne
    source: "Rochefort et Lille · les 13 personnes qui ont répondu à l'arrivée et en partant · courbes lissées à partir de la moyenne et de l'écart-type"
  preuves:
    - valeur: 54 %
      texte: ont soutenu une proposition qu'ils auraient rejetée en arrivant
      detail: Rochefort, 13 personnes sur 24
      # Facultatif : une pastille par personne (oui = pastilles pleines, sur = total)
      oui: 13
      sur: 24
    - valeur: 8,8 / 10
      texte: "note donnée à la question « Recommanderiez-vous la soirée à un proche ? »"
      detail: Rochefort, moyenne de 20 réponses
  lien: Voir tous les résultats

# La frise et la carte des dates (onglet « Rencontres »)
rencontres:
  titre: Les rencontres
  lien: Toutes les rencontres

# Les appels, dans l'ordre d'affichage
appels:
  titre: Faire grandir le mouvement
  liste:
    - pour: Villes et organisations
      titre: Accueillir une rencontre
      texte: Une salle, une quarantaine de personnes d'horizons différents, un sujet qui compte chez vous. Nous apportons le format, l'animation et l'outil de vote.
      bouton: Proposer une date
      lien: /contact/?profil=hote
    - pour: Citoyennes et citoyens
      titre: Participer
      texte: Venez à la prochaine soirée près de chez vous. Aucune connaissance requise, seulement l'envie d'écouter.
      bouton: Voir les dates
      lien: /rencontres/

# Bandeau de logos (onglet « Partenaires »)
partenaires:
  titre: Ils nous accompagnent
  lien: Qui sommes-nous
---

Voter dans le vide... Écouter des débats qui ne changent rien ni personne. Sommes-nous condamnés à cette seule manière désolante de contribuer à la politique ?

Étonnamment d'accord est un espace de création et de contribution de mesures politiques. Pour nourrir le débat avec des solutions concrètes venant de tous les Français. Pour réimaginer en mieux la démocratie française. Pour penser ensemble depuis nos différences et avec le respect que l'on se doit.

Nous ne voulons qu'une chose : contribuer au bien commun. *Et toi ?*
