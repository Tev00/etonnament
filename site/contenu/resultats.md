---
# ════════════════════════════════════════════════════════════════════
#  LES RÉSULTATS  →  https://etonnamment.fr/resultats/
#
#  Cette page montre ce que les soirées changent, toutes soirées confondues.
#  Le détail des votes est sur la page de chaque soirée (en pourcentages,
#  jamais en nombre de votes).
#
#  Le thermomètre vient de contenu/accueil.md (impact → thermometre).
#  Les mesures ci-dessous se recalculent avec : npm run impact
#  Le texte sous la deuxième ligne de tirets est « Comment nous mesurons ».
# ════════════════════════════════════════════════════════════════════

titre_onglet: Les résultats — Étonnamment d'accord
description: Ce que changent les soirées Étonnamment d'accord, mesuré à l'arrivée et en fin de soirée.
titre: Les résultats
chapo: "À l'arrivée puis en fin de soirée, on pose les mêmes questions. Voici ce qui change, toutes soirées confondues."

# Les cartes sous le thermomètre, dans l'ordre d'affichage.
# « oui » et « sur » (facultatifs) dessinent une pastille par personne.
mesures:
  - valeur: "+14"
    texte: "points sur le thermomètre inversé : ce que l'on pense que l'autre camp ressent envers nous"
    detail: "de 30 à 44 sur 100 · 12 personnes ayant répondu à l'arrivée et en partant · Paris, Rochefort et Lille"
  - valeur: "49 %"
    texte: ont soutenu une proposition qu'ils auraient rejetée en arrivant
    detail: "17 personnes sur 35 · Paris, Rochefort et Lille"
    oui: 17
    sur: 35
  - valeur: "8,5 / 10"
    texte: "note donnée à la question « Recommanderiez-vous la soirée à un proche ? »"
    detail: "moyenne de 30 réponses · Paris, Rochefort et Lille"
  - valeur: "+50"
    texte: Net Promoter Score
    detail: "57 % donnent 9 ou 10, 7 % donnent 6 ou moins (échelle de −100 à +100) · Paris, Rochefort et Lille"

soirees_titre: Soirée par soirée
soirees_texte: Les propositions écrites et votées à chaque soirée, avec la répartition des votes.

legende: La hauteur des colonnes donne la part des votes.
lecture_titre: Comment nous mesurons
---

- **Les mêmes questions, deux fois.** Un questionnaire à l'arrivée, un autre en fin de soirée, sur téléphone. Pour les comparaisons avant / après, on ne garde que les personnes qui ont répondu aux deux.
- **Le thermomètre** va de 0 (très froid, défavorable) à 100 (très chaleureux, favorable) envers les personnes d'un camp politique auquel on s'oppose. Le **thermomètre inversé** demande ce que l'on pense que ces personnes ressentent envers nous.
- **Le Net Promoter Score** part de la note de recommandation sur 10 : la part de 9 et 10, moins la part de 6 et moins. Il va de −100 à +100.
- **Ce n'est pas un sondage.** Les salles comptent une quarantaine de personnes, et toutes ne répondent pas au questionnaire de fin. Le nombre de réponses est toujours indiqué.
