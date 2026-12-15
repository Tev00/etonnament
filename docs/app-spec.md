# Étonnamment d'accord — App technique

Spec de conception. À lire avant d'écrire du code.
Version 1 — schéma PocketBase, règles d'API, machine à états des phases.

---

## 0. Architecture

```
Navigateur (3 surfaces)                    Serveur
┌──────────────────────────┐
│ /app/index.html          │  participant (téléphone)
│ /app/projection.html     │  grand écran            ──►  PocketBase
│ /app/regie.html          │  facilitateur                (VPS, SQLite)
└──────────────────────────┘                              + pb_hooks/
        Netlify (statique)                                temps réel SSE
```

Trois fichiers HTML séparés, un module JS partagé (`app.js`), pas de routeur SPA.
Motif : moins de pièces mobiles le soir même, et la projection tourne sur un
navigateur inconnu (celui du vidéoprojecteur).

**Temps réel.** Les trois surfaces s'abonnent à la collection `session`.

⚠️ **Les collections « view » n'émettent pas d'événements temps réel.** Vérifié
sur l'instance (8 sept.) : en s'abonnant simultanément à `entry_answers` et à
`entry_results`, la création d'une réponse déclenche bien `event:entry_answers`
et **rien** sur `entry_results`. C'est logique — PocketBase émet sur l'écriture
d'un enregistrement, et personne n'écrit jamais dans une vue.

La projection s'abonne donc aux collections **sources** (`entry_answers`,
`votes`) et **relit la vue** à chaque événement. Le GET périodique de
`app.js` sert de filet : si un événement se perd, l'écran se corrige tout seul
en 15 s au lieu de rester figé.

---

## 1. Collections

### 1.1 `participants` — collection de type **auth**

Identité anonyme et persistante. À la première visite, le client génère
`username` + `password` aléatoires, crée le compte, s'authentifie, et stocke
le token dans `localStorage`. Aucun email, aucun mot de passe saisi par l'humain.

| Champ | Type | Notes |
|---|---|---|
| `username` | auth | généré : `p_` + 16 car. aléatoires |
| `password` | auth | généré : 32 car. aléatoires, stocké côté client |
| `island` | number | 1..N, `null` tant que non assigné. **Écrit par le hook uniquement** |
| `entry_done` | bool | mission d'entrée terminée |
| `pair_color` | text | couleur hex de l'appariement du stage `consigne` (§2.5). Vide si non apparié |
| `pair_code` | text | code à 6 caractères partagé avec le même partenaire, secours daltonisme |
| `created` | auto | sert d'ordre d'arrivée |

> **Pourquoi un compte auth plutôt qu'un simple UUID en localStorage ?**
> Sans auth, les règles d'API ne peuvent pas référencer `@request.auth`, donc
> n'importe qui peut écrire n'importe quoi. Avec un compte anonyme, on garde
> l'anonymat total *et* on obtient des règles par enregistrement. Même friction
> pour le participant : zéro.

### 1.2 `entry_answers` — mission d'entrée

Une ligne par (participant, question). Enregistrement au fil de l'eau : si
quelqu'un abandonne à Q5, les 4 premières lignes existent déjà.

| Champ | Type | Notes |
|---|---|---|
| `participant` | relation → participants | |
| `question` | text | clé de question — voir `shared/questions.js` pour le jeu actuel |
| `choice` | text | clé de l'option (ex. `p1_1_c2`) pour une question à choix, ou le nombre choisi en texte (ex. `73`) pour une question à curseur |

**Index unique** sur `(participant, question)` — permet un *upsert* si le
participant revient en arrière et change sa réponse.

> Le libellé français des questions et des options **ne vit pas en base**.
> Il vit dans `questions.js` côté front (annexe A du déroulé). La base ne
> stocke que des clés. Ça permet de corriger une faute de frappe sans toucher
> aux données.

### 1.3 `statements` — énoncés soumis au vote

~26 lignes : 6 graines pré-chargées + 20 issues des îlots après validation régie.

| Champ | Type | Notes |
|---|---|---|
| `text` | text (max 300) | |
| `active` | bool | `false` par défaut ; passe à `true` à la validation régie |
| `constat` | text (max 2000) | constat de la tablée, copié depuis `propositions.problem` à la validation (et resynchronisé avec le texte) ; affiché au-dessus de l'énoncé pendant le vote. Vide pour les graines. Ajouté par la migration `server/pb_migrations/1765500000_statements_constat.js`. |

**Pas de champ `source`.** Les graines doivent être indistinguables : le plus
simple est que l'information n'existe pas dans cette collection. La provenance
reste dans `propositions`.

### 1.4 `propositions` — gabarit de saisie des îlots

Séparée de `statements`. C'est **la frontière d'anonymat** : `propositions`
porte le numéro d'îlot, `statements` ne le porte pas. L'étape de validation
régie fait la copie et coupe le lien.

| Champ | Type | Notes |
|---|---|---|
| `island` | number | visible régie uniquement |
| `problem` | text | problème visé — jamais versionné, régie ne le modifie pas |
| `description` | text (max 300 côté UI ; pas de limite en base) | 2 phrases, écrites par l'îlot — version *initiale*, jamais réécrite par la régie |
| `effect` | text | effet attendu, version *initiale* — idem |
| `description_final` | text | ajouté le 12 oct. — réécriture régie de `description`, vide tant que `modified` est faux |
| `effect_final` | text | ajouté le 12 oct. — idem pour `effect` |
| `modified` | bool | ajouté le 12 oct., défaut `false` — bascule à `true` dès que la régie enregistre une édition (§2.7) |
| `status` | select | `draft` \| `validated` \| `rejected` |
| `statement` | relation → statements | rempli à l'injection |

> `description`/`effect` ne sont **jamais** écrasés par une édition régie —
> c'est tout le sens de la séparation initiale/finale. L'îlot continue de ne
> voir et modifier que `description`/`effect` (son propre formulaire,
> `app/index.html`, est inchangé par cet ajout). Le texte réellement copié
> dans `statements` — donc ce sur quoi la salle vote — est la version
> *effective* : `description_final` si `modified = true`, sinon
> `description` (voir `effectiveText()` dans `regie.html`).

### 1.5 `votes`

| Champ | Type | Notes |
|---|---|---|
| `participant` | relation → participants | |
| `statement` | relation → statements | |
| `value` | select | `disagree_strong` \| `disagree` \| `neutral` \| `agree` \| `agree_strong` \| `skip` |

**Index unique** sur `(participant, statement)`.
Échelle de Likert à 5 niveaux : `disagree_strong` (pouce bas, « pas du tout d'accord »), `disagree` (« plutôt pas d'accord »), `neutral` (« motus », au milieu), `agree` (« plutôt d'accord »), `agree_strong` (pouce haut, « tout à fait d'accord »).
`neutral` = « motus ». `skip` = « passer » — on l'enregistre pour ne pas
re-présenter la carte, mais il est exclu des agrégats.

### 1.6 `feedback` — clôture

| Champ | Type | Notes |
|---|---|---|
| `participant` | relation → participants | |
| `answers` | json | 7 réponses (contenu du 12 oct., `shared/questions.js` `FEEDBACK`) : 2 curseurs 0-100, 1 curseur 0-10 (NPS), 2 à choix, 2 texte libre |

Un seul enregistrement par participant (json plutôt que lignes : pas d'agrégat
temps réel nécessaire, et le texte libre se prête mal aux lignes).

> F1/F2/F3 reposent mot pour mot les trois questions de la Partie 2 de la
> mission d'entrée (`p2_a`/`p2_b`/`p2_c`) — une vraie mesure avant/après sur
> les trois, pas seulement sur une comme l'ancien contenu (événement 1). Les
> garder synchronisées si l'une des deux copies est éditée (`questions.js`
> porte la même note des deux côtés).

### 1.7 `session` — enregistrement unique, la machine à états

Une seule ligne, `key = "main"`. Tout le monde la lit, seule la régie l'écrit.

| Champ | Type | Défaut | Rôle |
|---|---|---|---|
| `key` | text unique | `main` | |
| `stage` | select | `accueil` | écran par défaut du participant (voir §3) |
| `entry_open` | bool | `true` | mission d'entrée ouverte |
| `matching_open` | bool | `false` | appariement par couleur ouvert (stage `consigne`, §2.5) |
| `matching_view` | select | `idle` | `idle` \| `color_assignment` \| `searching` — les deux non-idle affichent la même chose côté participant (§2.5) |
| `islands_count` | number | `10` | nombre d'îlots actifs |
| `polquiz_open` | bool | `false` | saisie du Pol' quiz ouverte (stage `polquiz`, §2.6) |
| `propositions_open` | bool | `false` | saisie des propositions |
| `vote_open` | bool | `false` | vote Polis |
| `feedback_open` | bool | `false` | questionnaire de clôture |
| `projection_view` | select | `idle` | `idle` \| `entry` \| `vote` \| `programme` \| `proposition` |
| `projection_question` | text | `q1` | quelle question projeter |
| `projection_page` | number | `0` | pagination des résultats de vote (rang ; ne sert plus que de repli quand `projection_statement` est vide ou inconnu) |
| `projection_statement` | text (max 50) | `""` | ajouté le 15 déc. — id de l'énoncé projeté pendant les résultats, écrit par la régie (« Énoncé suivant », etc.). Le vote reste ouvert pendant les résultats et le classement bouge à chaque vote : épingler par id évite que l'écran change d'énoncé tout seul. Migration `server/pb_migrations/1765800000_session_projection_statement.js`. |
| `text_summary` | text | `""` | résumé IA des propositions les plus consensuelles (§2.4), écrit par `/api/summarize-votes` |
| `projection_proposition` | json | vide | ajouté le 20 nov. — la proposition projetée (`projection_view = proposition`) : `{id, description}`, texte *effectif* copié par le bouton « Projeter à l'écran » de la régie. Jamais de numéro de tablée : la projection ne lit pas `propositions` (§1.4), tout passe par `session`. Depuis le 15 déc. : `{id, description, statement}` — `statement` = l'id de l'énoncé si la proposition est validée, pour que les téléphones puissent la mettre en avant (voir ci-dessous). |

**Revoter sur l'énoncé projeté (15 déc.).** Quand le vote est ouvert et qu'un
énoncé est à l'écran — `projection_view = vote` avec `projection_statement`, ou
`projection_view = proposition` avec `projection_proposition.statement` — le
téléphone le met en tête du panneau Vote, à la place de la pile : son vote
surligné (ou « pas encore voté » / « passé »), et un geste pour en changer
(update du `votes` existant, permis tant que `vote_open`). La pile reprend
quand l'écran passe à autre chose. Les points de la projection suivent.

### 1.8 `facilitators` — collection de type **auth**

Comptes créés à la main dans l'admin PocketBase. Deux comptes, pas un :
si le téléphone du facilitateur meurt, quelqu'un d'autre reprend la régie.

---

## 2. Collections « view » (agrégats)

Des collections en lecture seule définies par du SQL. Elles évitent d'exposer
les réponses brutes au public tout en permettant la projection en temps réel.

### 2.1 `entry_results`

```sql
SELECT
  (question || '__' || choice) AS id,
  question,
  choice,
  COUNT(*) AS n
FROM entry_answers
GROUP BY question, choice
```

### 2.2 `participant_count`

```sql
SELECT
  'total' AS id,
  COUNT(*) AS n
FROM participants
WHERE entry_done = true
```

Nécessaire pour afficher « 34 personnes sur 58 » — les effectifs absolus
demandés au §1.5 du brief.

### 2.3 `vote_results`

```sql
SELECT
  s.id AS id,
  s.text AS text,
  SUM(CASE WHEN v.value IN ('agree','agree_strong')       THEN 1 ELSE 0 END) AS agree,
  SUM(CASE WHEN v.value = 'neutral'                       THEN 1 ELSE 0 END) AS neutral,
  SUM(CASE WHEN v.value IN ('disagree','disagree_strong') THEN 1 ELSE 0 END) AS disagree,
  SUM(CASE WHEN v.value = 'agree_strong'                  THEN 1 ELSE 0 END) AS agree_strong,
  SUM(CASE WHEN v.value = 'disagree_strong'               THEN 1 ELSE 0 END) AS disagree_strong
FROM statements s
LEFT JOIN votes v ON v.statement = s.id AND v.value != 'skip'
WHERE s.active = true
GROUP BY s.id
```

**Le tri se fait côté client**, pas en SQL — pour pouvoir l'ajuster le soir même
sans migration :

```js
const n = agree + disagree;                 // neutral exclu du dénominateur
const lean = n ? Math.abs(agree - disagree) / n : 0;
// lean proche de 1 → consensuel     lean proche de 0 → clivant
// Tous les énoncés sont classés ensemble, quel que soit n.
```

Trier par `lean` décroissant donne l'ordre « du plus consensuel au plus clivant »
du brief. Le clustering d'opinions (P1) n'est pas dans ce périmètre.

### 2.4 Résumé IA du vote — `POST /api/summarize-votes`

Hook facultatif (`server/pb_hooks/summarize-votes.pb.js`, auth `facilitators`),
déclenché à la demande par un bouton régie, pas automatiquement :

1. Recalcule les tallies à la main depuis `statements` (`active = true`) et
   `votes` (`value != "skip"`) — PAS depuis la vue `vote_results` : le
   binding DAO du hook (`$app.findRecordsByFilter`) renvoie les bonnes lignes
   mais des colonnes agrégées (`SUM(CASE...)` dans le SQL de la vue) toujours
   à 0, alors que la même vue est correcte via l'API REST normale (constaté
   le 9 sept). Garde les `TOP_N` (5) propositions où `agree >= disagree`
   triées par `agree / (agree + disagree)` décroissant — l'accord, pas le
   consensus symétrique de `lean` en 2.3.
2. Appelle l'API Messages d'Anthropic (`claude-haiku-4-5`, pas de streaming,
   un seul message) avec ces propositions et le texte d'instruction lu dans
   `server/pb_hooks/prompts/vote-summary.txt` — fichier à part, relu à chaque
   appel, pour pouvoir l'ajuster sans toucher au code ni redémarrer PocketBase.
3. Écrit le texte renvoyé dans `session.text_summary`.

Les trois surfaces le lisent déjà en temps réel via `App.onSession` (spec §3) :
rien de nouveau à câbler côté client au-delà de l'affichage. La projection
l'affiche sous les résultats du vote, en second temps, dès qu'il existe.

Clé `ANTHROPIC_API_KEY` fournie par `EnvironmentFile=-/opt/pocketbase/.env`
dans `pocketbase.service` (le `-` la rend optionnelle : le service démarre
même sans, le hook répond juste 500). Jamais committée.

### 2.5 Appariement par couleur — `POST /api/assign-matching`

> **Retiré le 11 déc.** — non utilisé aux derniers événements : hook `assign-matching`, overlay participant et onglet régie supprimés du code. Les champs `participants.pair_*` et `session.matching_*` restent en base, inutilisés ; le stage `consigne` reste (texte « trouvez quelqu'un qui… » seul). Ce qui suit est conservé pour l'historique.

Jeu de rencontre du stage `consigne` : ~70 participants retrouvent leur
binôme en cherchant la même couleur de fond dans la salle, avec un code à 6
caractères en secours (accessibilité daltonisme — jamais la couleur seule).
Volontairement minimal : pas de collection `pairs`, pas d'étape de
confirmation. Juste deux champs de plus sur `participants` (§1.1) et un écran
plein cadre côté client.

1. La régie ouvre `matching_open` (bascule générique, comme `vote_open`) puis
   clique « Attribuer les paires », qui appelle ce hook
   (`server/pb_hooks/assign-matching.pb.js`, auth `facilitators`) — **autant
   de fois que nécessaire pendant la phase**, pas une seule (voir plus bas).
2. Le hook lit les `participants` avec `entry_done = true` ET **sans
   `pair_color`** — pas tout le monde, exprès (voir plus bas) —, les mélange
   (Fisher-Yates — pas l'ordre d'arrivée, qui grouperait les gens venus
   ensemble), les découpe en paires, génère une couleur (teintes réparties
   sur 360°, luminosité 34-56% pour rester lisible en texte blanc quelle que
   soit la teinte) et un code à 6 caractères par paire, et écrit les deux sur
   les deux `participants` de chaque paire.
3. **Nombre impair** : le dernier tiré ne reçoit ni couleur ni code — pas une
   couleur que personne d'autre ne porte, ce qui le laisserait chercher un
   match inexistant. Reste candidat pour l'appel suivant, donc se résorbe
   tout seul dès qu'une personne de plus finit la mission. Voir §5.1 côté
   participant et le roster régie pour la résolution manuelle si besoin.
4. Le hook met `session.matching_view = 'searching'`. `color_assignment`
   existe dans le schéma mais n'est pas déclenché séparément : les deux
   valeurs non-`idle` affichent la même chose côté participant (décision du
   9 sept — un seul geste régie, pas de temps de « préparez-vous »).

**Deux bugs réels trouvés le 10 sept lors du premier vrai essai** (« plusieurs
participants sans paire », rapporté par Paul — reproduit à ~50% de la salle) :

- **Le hook rebattait TOUT LE MONDE à chaque appel**, pas seulement les
  nouveaux arrivants. Personne ne finit la mission d'entrée à la même
  seconde, donc la régie appuie forcément plusieurs fois sur ce bouton — et
  chaque rappel réattribuait une nouvelle couleur à des gens déjà appariés.
  Le téléphone de quelqu'un qui n'avait pas immédiatement rechargé
  affichait alors sa couleur devenue périmée : personne d'autre dans la
  salle ne la portait plus, indiscernable de « jamais apparié ». Corrigé en
  rendant le hook incrémental (§2 ci-dessus) : il ne touche jamais un
  `participants` qui a déjà une `pair_color`.
- **`txApp.findRecordsByFilter(..., 0, 0)` À L'INTÉRIEUR d'une transaction
  peut renvoyer le même enregistrement plusieurs fois** — confirmé avec un
  export de diagnostic montrant un même id présent 2-3 fois dans le
  résultat. Chaque doublon repassait par `set()`+`save()`, donc la dernière
  occurrence d'une personne écrasait sa propre paire déjà posée par une
  occurrence précédente, laissant son vrai partenaire orphelin — un second
  bug indépendant du premier, qui survivait même après le correctif
  incrémental. Corrigé en passant une limite explicite (500, très au-dessus
  de tout effectif réel) plutôt que 0, plus un dédoublonnage par id en
  filet. **Le même idiome (`limit=0`) existe aussi dans
  `assign-island.pb.js`** (`members`, une vraie collection comptée par
  `size[isl]++` — un doublon y aurait faussé l'équilibrage des îlots pour de
  vrai, silencieusement) **et `summarize-votes.pb.js`** (`statements`/
  `votes`, hors transaction — risque non confirmé mais protégé par
  précaution) : les trois ont reçu la même limite explicite le même jour.

Côté participant (`app/index.html`), un overlay plein écran (`#matchingOverlay`,
en dehors de `.wrap`, par-dessus logo et bandeau de connexion) s'affiche
quand `stage === 'consigne' && matching_open === true && matching_view !==
'idle'`. La couleur et le code viennent de `me.pair_color`/`me.pair_code`,
lus via `App.refreshParticipant()` — déjà rappelé à chaque session, rien de
nouveau à interroger (même plomberie que le numéro d'îlot). Sans
`pair_color` (nombre impair), l'écran affiche « Pas encore de paire — allez
voir la régie » plutôt qu'un fond vide qui a l'air cassé.

Côté régie (10 sept), le roster n'est plus lecture seule : chaque personne a
son propre menu (déplacer vers un autre groupe — y compris un groupe déjà
formé, ce qui crée un trio sans rien de spécial à coder côté serveur — ou
« sans paire », ou « nouveau groupe »). Écrit en client-side direct
(`R().collection('participants').update(...)`, comme le déplacement
manuel d'îlot déjà en place), pas via un hook : la règle d'update de
`participants` est déjà ouverte aux facilitators pour tous les champs.
« Nouveau groupe » génère une couleur/code à part côté régie (teinte
aléatoire, pas la répartition 360°/n du hook) — ajustement manuel rare et
unitaire, pas besoin de reproduire l'algorithme exact.

Chaque écran participant affiche aussi, en permanence et en tout petit en
bas d'écran (`#participantId`), les 4 derniers caractères de son
`username` — la même règle que `shortName()` dans regie.html, pour que
régie et participant lisent la même chaîne sans conversion mentale. Sert à
localiser quelqu'un dans le roster (paire cassée, îlot égaré), pas à
attirer l'œil du participant lui-même.

### 2.6 Pol' quiz — entre `ilots` et `propositions` (ajouté le 9 oct., format
jeu ajouté le 12 oct.)

Quiz à choix unique sur la confiance politique, avec sources (questions.js,
`window.POLQUIZ`, 5 questions (une par paire de tablées, 4 déc.) + 3 questions de rechange — `spare: true`,
jamais jouées dans l'enchaînement normal ; une par bouton en régie), affiché sur le stage `polquiz`,
gardé par le booléen `polquiz_open` comme les autres phases (§3, §4).

**Une réponse par îlot** (le « scribe » de la tablée répond pour tous),
même logique de stockage que `propositions` — `polquiz_answers`, un
enregistrement par îlot (`island` number, `answers` json
`{ pq1: 'pq1_c2', … }`). Ça, ça n'a pas changé le 12 oct. Ce qui a changé :
**c'est la régie qui mène le tempo, pas l'îlot.** Avant, chaque îlot
avançait à son rythme (première question sans réponse). Depuis le 12 oct.,
l'état du jeu — quelle question, dans quelle phase — vit dans `session` et
est le même pour toute la salle :

| Champ | Type | Rôle |
|---|---|---|
| `polquiz_question` | text | clé de la question à l'écran, `''` = pas commencé |
| `polquiz_phase` | select | `idle` \| `question` \| `reveal` \| `done` |
| `polquiz_started_at` | number | `Date.now()` au lancement de la question — sert de référence au minuteur visuel, partagée par tous les téléphones |
| `polquiz_ranking` | json | classement final, écrit par la régie à la clôture (voir plus bas) — `[{ island, correct }, …]` |

Déroulé d'une question, entièrement au clic régie (`regie.html`, fieldset
Pol' quiz) :

1. **« Démarrer » / « Question suivante »** — avance à la question suivante
   de l'enchaînement principal (les 6 non-`spare`, dans l'ordre du tableau),
   passe `polquiz_phase` à `question`, pose `polquiz_started_at = Date.now()`.
   L'îlot peut taper une réponse, la changer, retaper — rien n'est verrouillé
   tant que la régie n'a pas révélé.
2. **Minuteur de 30 s, purement visuel** (`window.POLQUIZ_COUNTDOWN`) —
   calculé côté client à partir de `polquiz_started_at`, identique sur tous
   les téléphones et sur la projection puisqu'ils partent tous de la même
   valeur. Il n'arrête rien tout seul : c'est un choix délibéré (confirmé
   avec Paul) — la régie regarde la salle, pas l'horloge, et clique
   « Révéler » quand elle juge que c'est le moment, avant ou après 30 s.
3. **« Révéler la réponse »** — passe `polquiz_phase` à `reveal`. Les
   téléphones et la projection affichent alors la bonne réponse en relief,
   l'explication et la source (`q.correct`/`q.explanation`/`q.source`).
   Les boutons de réponse se désactivent **côté client seulement** (confirmé
   avec Paul : pas de verrou serveur — même niveau de confiance que le
   reste de l'app participant, pas un examen à l'épreuve de la triche).
4. **« Question de rechange »** — bascule directement sur `pq_spare`,
   disponible à tout moment si une question tombe à plat ou pour départager
   un ex æquo.
5. **« Terminer — calculer le classement »** — la régie (déjà authentifiée
   `facilitators`, déjà en lecture sur `polquiz_answers` de toute façon) lit
   TOUS les enregistrements, compte les bonnes réponses par îlot en
   comparant à `q.correct` pour chaque question de `POLQUIZ` (`spare`
   compris, au cas où elle a servi), trie par score décroissant, et écrit
   le résultat dans `session.polquiz_ranking` avant de passer `polquiz_phase`
   à `done`.
6. **« Recommencer »** — remet tout à `idle`/`''`/`0`/`null`.

**Pourquoi le classement passe par `session` et pas par une règle
assouplie sur `polquiz_answers`** : la règle de lecture reste identique à
`propositions` (§1.4, §4) — un îlot ne lit que ses propres réponses,
jamais celles des autres tables. Le classement final concerne TOUTES les
tables à la fois ; plutôt que d'ouvrir `polquiz_answers` en lecture
publique (risque faible — un score de quiz n'a rien de la sensibilité
politique d'une proposition — mais un changement de principe de
confidentialité pour un gain évitable), c'est la régie qui calcule et
publie un instantané dans `session`, déjà 100 % public en lecture. Même
raisonnement, même patron que `text_summary` pour le résumé IA (§2.4) :
un calcul fait une fois, côté facilitateur, écrit dans `session`, lu tel
quel par tout le monde.

**Où ça s'affiche** : la projection (`projection.html`) montre la consigne,
la question + minuteur, la révélation, puis le classement, automatiquement
dès que `stage = 'polquiz'` — pas besoin que la régie bascule un
`projection_view` séparé, contrairement aux vues mission/vote. Les
téléphones participants montrent la même chose EXCEPT le classement final :
en phase `done`, ils affichent juste « regardez l'écran » (décision Paul,
cohérente avec le fait qu'aucun autre résultat agrégé — vote, mission — ne
s'affiche jamais par îlot sur le téléphone, toujours sur la projection).

Règles d'API sur `polquiz_answers` (inchangées depuis le 9 oct.) :

```
list/view : island = @request.auth.island || FACILITATOR
create    : island = @request.auth.island && @collection.session.polquiz_open = true
update    : idem create, ou FACILITATOR
delete    : FACILITATOR
```

✅ **Schéma complet sur l'instance live** : `polquiz_open`/`polquiz_question`/
`polquiz_phase`/`polquiz_started_at`/`polquiz_ranking` sur `session`, et la
collection `polquiz_answers` (`island` number requis, `answers` json,
`created`/`updated` autodate, les quatre règles ci-dessus) — tout créé via
l'API superuser (`_superusers/auth-with-password` puis `PATCH`/
`POST /api/collections`), pas par ce dépôt (toujours pas de migration
automatisée). Vérifié à chaque ajout : liste anonyme sur `polquiz_answers`
renvoie toujours `0 items`, pas une fuite.

### 2.7 Édition régie des propositions (ajouté le 12 oct.)

La régie peut réécrire la description et l'effet d'une proposition sans
toucher à ce que l'îlot a écrit — pour corriger une formulation ambiguë,
couper une proposition trop longue, ou neutraliser une tournure avant le
vote, sans perdre la trace du texte d'origine.

1. Bouton « Modifier » sur chaque proposition (`regie.html`, fieldset
   Propositions) — ouvre un panneau avec deux champs texte, pré-remplis par
   la version effective actuelle (`description_final`/`effect_final` si déjà
   modifiée, sinon `description`/`effect`).
2. « Enregistrer la modification » écrit dans `description_final`/
   `effect_final` et passe `modified` à `true` — `description`/`effect`
   (l'îlot) ne sont jamais touchés par ce chemin.
3. **Si la proposition est déjà validée** (`statement` pointe vers un
   énoncé existant), l'enregistrement met aussi à jour `statements.text` en
   place, dans la même opération. Nécessaire : une fois `status =
   'validated'`, le bouton « Valider → énoncé » n'est plus affiché, donc
   rien d'autre ne resynchroniserait le texte voté avec l'édition.
4. « Revenir à la version initiale » repasse `modified` à `false` (et
   resynchronise `statements.text` sur `description` si déjà validée) sans
   effacer `description_final`/`effect_final` — l'édition reste en base,
   simplement ignorée, au cas où la régie voudrait la rétablir.
5. `validate()` (le bouton « Valider → énoncé ») envoie désormais la version
   *effective* (`effectiveText(p)`, §1.4) dans `statements.text`, plus la
   même resynchronisation défensive que le point 3 si un `statement` existe
   déjà (reclique après une édition entre-temps).

Le roster régie affiche un tag « modifié » (accent) à côté du statut, et un
encart « Version finale (régie), envoyée au vote » sous le texte d'origine
quand `modified` est vrai — toujours visible à côté de la version initiale,
jamais à sa place : la régie doit pouvoir comparer les deux d'un coup d'œil,
pas deviner ce qui a changé.

---

### 2.8 Un point par participant sur la projection (ajouté le 11 déc.)

`GET /api/projection-dots` (public, `server/pb_hooks/projection-dots.pb.js`),
lu toutes les 2 s par `projection.html` et dessiné par `app/shared/dots.js`.
Le mode suit `session.stage` :

| Stage | Mode | Ce que montre chaque point |
|---|---|---|
| `accueil`, `cloture`, autres | `arrive` | une personne connectée (tournesol, les nouveaux entrent par le bas) |
| `mission` | `entry` | nombre de réponses données (une colonne par réponse, « Terminé ») |
| `consigne`, `ilots` | `tables` | sa tablée |
| `polquiz` | `polquiz` | question : la tablée a répondu ou non ; révélation : la case de la réponse choisie par la tablée |
| `propositions` | `props` | l'état de la tablée : écrit (dernière modif. < 30 s), en pause, pas commencé, retenue ; cercle en pointillé = 2e proposition |
| `vote` | `vote` | nombre d'énoncés votés : 0, 1, 2, 3, 4 et +, toutes |
| `projection_view = 'vote'` | `results` (`?want=results&statement=`) | la réponse à cet énoncé (5 colonnes) — remplace la courbe de sable, qui reste sur `?viz=sable`. Depuis le 15 déc., chaque vote y est une poignée de 14 à 32 grains (nombre tiré de la clé, stable) : ils tombent du ciel sans rebond, et glissent grain par grain vers une autre colonne quand l'avis change |

Anonymat : aucun identifiant ne sort. Chaque point porte une clé hachée avec
un sel tiré au démarrage et le mode (et l'énoncé en `results`) : on ne peut
pas suivre un point d'un écran à l'autre, donc pas relier une tablée à un
vote. La tablée n'est jamais donnée avec un vote. Pendant une question du
Pol' quiz on dit seulement « a répondu », la réponse ne sort qu'à la
révélation. `results` est vide tant que `projection_view` n'est pas `vote`
(même garde que `vote_results`). « Écrit » est un état de tablée, pas de
personne : `propositions` n'a pas d'auteur.

`?points=non` sur la projection coupe les points.

### 2.9 Régie pilotable au téléphone (ajouté le 11 déc.)

`regie.html`, onglet **Soirée** (par défaut) :

- **Étapes** (`STEPS`) : accueil → mission → (rencontre, facultative) →
  tablées → Pol' quiz → propositions → vote → résultats → questionnaire de
  fin. Un bouton « Étape suivante » écrit d'un coup `stage`, les quatre
  ouvertures de phase (`polquiz_open`, `propositions_open`, `vote_open`,
  `feedback_open` — une seule vraie à la fois) et `projection_view`
  (`vote` aux résultats, `idle` ailleurs). `entry_open` n'est écrit qu'à
  l'accueil et à la mission (vrai), puis laissé tel quel pour les
  retardataires. Le vote se ferme en passant aux résultats. Toast
  « Annuler » 6 s après chaque changement ; alerte si un réglage fin
  contredit l'étape, avec « Remettre les réglages de l'étape ».
- **Aperçu** : les points de la projection (`dots.js`, canvas virtuel
  960×480) et, aux résultats, l'énoncé à l'écran.
- **Barre du bas** : les actions de l'étape (Pol' quiz : démarrer, révéler,
  suivante, rechanges, terminer ; propositions : constats IA ; résultats :
  ◀ ▶, résumé IA). Elle déclenche les boutons de « Réglages », une seule
  logique.
- **Sécurité** : cadenas (rien n'est cliquable sauf les onglets),
  confirmations sur Recommencer le quiz, Terminer, Vider le résumé,
  Revenir d'une étape, ouvrir le vote sans proposition retenue.
- **Téléphone** : onglets en bas, gros boutons, édition de proposition plein
  écran (brouillon conservé si la liste se redessine), écran gardé allumé
  (Wake Lock), vibration + toast quand tout le monde a fini une étape ou que
  le temps du Pol' quiz est écoulé, installable sur l'écran d'accueil
  (`regie.webmanifest`).

## 3. Machine à états

Deux mécanismes distincts, volontairement découplés :

- **`stage`** décide de l'écran par défaut du participant.
- **Les booléens** (`entry_open`, `vote_open`…) décident de ce qui est *permis*.

Pourquoi les séparer : le brief exige que le facilitateur n'attende jamais une
action des participants. Avec des booléens indépendants, la régie peut rouvrir
la mission d'entrée à 20h10 pour un retardataire sans faire reculer toute la
salle. Une machine à états strictement séquentielle rendrait ça impossible.

La régie affiche des libellés différents de la clé `stage` sur ses boutons
(`STAGE_LABELS` dans `regie.html`, ajouté le 9 oct.) — la clé stockée en base
ne change pas, seul l'intitulé lu par le facilitateur change :
`mission` → « Questionnaire | Intro », `consigne` → « Paires », `cloture` →
« Questionnaire | Fin ».

| `stage` | Écran participant | Ouvert normalement |
|---|---|---|
| `accueil` | déroulé, partenaires, calendrier | `entry_open` |
| `mission` (« Questionnaire \| Intro ») | questions à 5 degrés (Likert) et/ou à curseur 0-100, une par écran — contenu dans `shared/questions.js` | `entry_open` |
| `consigne` (« Paires ») | « trouve quelqu'un qui… » + appariement par couleur + n° d'îlot | — |
| `ilots` | numéro d'îlot en très grand | — |
| `polquiz` (« Pol' quiz ») | mini-quiz à choix unique, une réponse par îlot (§2.6) | `polquiz_open` |
| `propositions` | formulaire (membres de l'îlot) | `propositions_open` |
| `vote` | pile de cartes | `vote_open` |
| `resultats` | « regardez l'écran » | — |
| `cloture` (« Questionnaire \| Fin ») | 7 questions de feedback : 2 curseurs 0-100, 1 curseur 0-10 (NPS), 2 à 5 degrés (Likert), 2 texte libre | `feedback_open` |

Déroulé nominal, chaque transition déclenchée **manuellement** par la régie :

```
19h00  accueil       entry_open=true, islands_count=10
       mission       (les gens répondent en arrivant)
       consigne      → n° d'îlot affiché dès la fin de la mission
19h25  ─────────────  régie : entry_open=false
       ilots         projection_view=entry, la régie fait défiler les questions
       polquiz       polquiz_open=true (mini-quiz, une réponse par îlot)
20h00  propositions  propositions_open=true
       ─────────────  régie valide → statements.active=true
20h45  vote          vote_open=true, propositions_open=false
21h00  resultats     projection_view=vote, vote_open reste true (depuis le 15 déc. :
                     les retardataires votent, les points bougent en direct ;
                     la régie ferme le vote quand elle veut, menu ⋯)
21h15  cloture       feedback_open=true
```

Le bouton « numéro d'îlot » reste accessible depuis **tous** les stages
(exigence §1.4 : affichage persistant).

---

## 4. Règles d'API

Syntaxe PocketBase. `null` = admin uniquement. `""` = public.

Abréviation utilisée ci-dessous :
`FACILITATOR` ≡ `@request.auth.collectionName = "facilitators"`

| Collection | list / view | create | update | delete |
|---|---|---|---|---|
| `participants` | `id = @request.auth.id \|\| FACILITATOR` | `@collection.session.entry_open = true` | `FACILITATOR` | `null` |
| `entry_answers` | `participant = @request.auth.id \|\| FACILITATOR` | `participant = @request.auth.id && @collection.session.entry_open = true` | idem create | `null` |
| `statements` | `active = true && @collection.session.vote_open = true` … `\|\| FACILITATOR` | `FACILITATOR` | `FACILITATOR` | `FACILITATOR` |
| `propositions` | `island = @request.auth.island \|\| FACILITATOR` | `island = @request.auth.island && @collection.session.propositions_open = true` | idem create, ou `FACILITATOR` | `FACILITATOR` |
| `polquiz_answers` | `island = @request.auth.island \|\| FACILITATOR` | `island = @request.auth.island && @collection.session.polquiz_open = true` | idem create, ou `FACILITATOR` | `FACILITATOR` |
| `votes` | `participant = @request.auth.id \|\| FACILITATOR` | `participant = @request.auth.id && @collection.session.vote_open = true` | idem create | `null` |
| `feedback` | `FACILITATOR` | `participant = @request.auth.id && @collection.session.feedback_open = true` | `participant = @request.auth.id` | `null` |
| `session` | `""` | `null` | `FACILITATOR` | `null` |
| `entry_results` (view) | `""` | — | — | — |
| `participant_count` (view) | `""` | — | — | — |
| `vote_results` (view) | `@collection.session.projection_view = "vote" \|\| FACILITATOR` | — | — | — |

Trois points qui portent tout le poids :

1. **`island` n'est jamais écrit par le participant** — update réservé à
   `FACILITATOR`, et le hook d'assignation écrit via le DAO (qui contourne les
   règles). Sinon n'importe qui choisit son îlot.
2. **Les phases sont appliquées côté serveur**, pas seulement dans l'UI, via
   `@collection.session.<flag> = true`. Cacher un bouton n'est pas fermer un vote.
3. **`propositions` ne fuit jamais vers le public.** La règle de lecture exige
   d'être dans l'îlot ou d'être la régie.

> ✅ **Vérifié sur l'instance** (7 sept.). `@collection.session.entry_open = true`
> en règle de création sur `entry_answers` fonctionne : `entry_open = true` →
> création acceptée, `entry_open = false` → création refusée. Le motif est donc
> valide pour `propositions_open`, `vote_open` et `feedback_open`.
>
> ⚠️ **Piège à connaître.** Une création refusée par une règle renvoie
> **400 avec un corps d'erreur vide**, et non 403 — indiscernable au premier
> coup d'œil d'une erreur de validation ou de base de données. Avant de
> soupçonner le schéma, vérifier l'état du drapeau correspondant dans
> `session`. (Une *lecture* refusée, elle, renvoie bien 403.)

---

## 5. Assignation des îlots (hook serveur)

**Ne pas faire côté client.** Deux personnes qui scannent en même temps liraient
la même composition et se verraient attribuer le même îlot.

Route personnalisée dans `pb_hooks/`, appelée à la fin de la mission d'entrée :

```
POST /api/assign-island        auth : participant
```

Affectation **progressive** : chaque personne est placée à la seconde où elle
finit la mission, sans connaître les suivantes. Algorithme glouton, exécuté
**dans une transaction**, en relisant les compositions à l'intérieur de celle-ci
(fonction pure `chooseIsland`, révisée le 11 déc.) :

```
distance(p, q) = moyenne, sur les questions DIVERSITY_QUESTIONS auxquelles
                 les deux ont répondu, de |rang(p) − rang(q)| / 4      (0 à 1)

pour chaque tablée i :
    diversité(i) = moyenne de distance(moi, m) pour chaque membre m de i
                   (tablée vide : 0,5, neutre)
    excès(i)     = taille(i) − min(taille de toutes les tablées)
    candidate si excès(i) ≤ SIZE_SLACK (1)
    score(i)     = diversité(i) − SIZE_WEIGHT (0,3) × excès(i)

affecter à la tablée de score maximal ; égalité → la moins remplie ; puis au hasard
```

Placer quelqu'un là où il diffère le plus, en moyenne, de ceux déjà présents,
c'est maximiser pas à pas l'écart d'opinion deux à deux dans chaque tablée. Le
rang vient des clés de réponse (`p1_3_c4` → 4, de « pas du tout d'accord » à
« tout à fait d'accord ») : on mesure donc une distance, plus seulement
« même réponse / réponse différente » comme avant. L'équilibrage reste une
contrainte, pas un objectif secondaire : sans la marge `SIZE_SLACK`, la dernière
personne de chaque tour n'aurait qu'une tablée possible.

Mesuré le 11 déc. par simulation (70 personnes, 10 tablées, opinions
corrélées) : écart d'opinion moyen intra-tablée 0,405, contre 0,370 en
répartition aléatoire et 0,394 avec l'ancien algorithme (égalité stricte sur
deux questions), tablées toujours équilibrées à ±1. Relâcher l'équilibre
(`SIZE_WEIGHT` ≤ 0,05) ne gagne que ~0,005 de plus pour des tablées inégales :
non retenu. Le gain d'un algorithme en ligne est borné : la salle arrive dans
un ordre qu'on ne choisit pas.

`DIVERSITY_QUESTIONS` (les cinq propositions de la Partie 1, `p1_1`…`p1_5`) et
les trois réglages sont des constantes déclarées **à l'intérieur** du handler
`routerAdd` (pas en tête de fichier — un `var` de portée module n'est pas
fiablement visible depuis l'intérieur d'un callback de route sur PocketBase, à
cause de son architecture à VMs pré-chargées). Les questions doivent avoir une
échelle ordonnée dont les clés finissent par `_c<rang>` ; sinon elles sont
ignorées sans erreur. Changer le contenu de la mission d'entrée ne demande de
toucher que cette liste.

> **Historique** : à l'origine `q4`/`q6` (événement 1, rapport au mot
> « débat » / connaît quelqu'un de très éloigné). Le contenu de la mission
> d'entrée a été entièrement remplacé le 12 oct. pour le second événement,
> ces clés ont disparu de `questions.js` — le hook a été regénéralisé à cette
> occasion (constantes nommées plutôt que clés en dur) et repointé vers
> `p1_1`/`p1_4` (deux des cinq propositions de la Partie 1). Pendant la
> fenêtre entre le changement de contenu et cette correction, l'algorithme n'a
> pas planté : `sameA`/`sameB` valaient simplement 0 pour tout le monde, donc
> un équilibrage par taille uniquement, sans dimension de diversité — à
> surveiller si ce fichier change encore sans que ces deux constantes
> suivent.

**Question de constat (11 déc.)** : `p3_a`, dernière question de la mission,
texte libre — « Vous avez été assigné au thème : *{thème de la tablée}*. Quel
est selon vous le problème le plus important sur ce sujet ? Quel constat
avez-vous ? ». Comme le thème dépend de la tablée, l'affectation
(`assign-island`) se fait **avant** cette question, une fois les huit
questions d'opinion répondues (le client attend que la dernière réponse soit
partie, puis appelle le hook ; bouton « Réessayer » si le réseau manque). Les
arrivées par QR code de tablée la voient tout de suite. La réponse est dans
`entry_answers` (`question = p3_a`, `choice` = le texte), hors de l'affinité
(le hook ne lit que `p1_*`) et sans bouton de projection en régie.
Conséquence : `entry_done` passe à vrai à l'affectation, donc avant la
réponse à `p3_a`.

**Constat de synthèse par tablée — `POST /api/suggest-table-constat`** (11 déc.,
`server/pb_hooks/suggest-table-constat.pb.js`, auth `facilitators`, corps
`{ island, theme?, overwrite? }`) : relit les constats `p3_a` des membres de la
tablée, demande à Claude (`claude-sonnet-5-5`) UN constat de synthèse (30 mots
max, aucune solution), et l'écrit dans `propositions.problem` de la première
proposition de la tablée (créée en brouillon si absente). `description`, la
proposition, n'est **jamais** touchée. Pas d'écrasement d'un constat déjà
rédigé sans `overwrite: true`, et jamais sur une proposition retenue/écartée.
Renvoie `{ island, count, constat, written, reason }`. La régie (onglet
Propositions) lance un appel par tablée en parallèle ; les téléphones de la
tablée voient le constat arriver (abonnement temps réel). Les constats partent
sans identifiant ni nom de tablée. Prompt éditable à chaud :
`prompts/table-constat.txt`. ⚠️ `max_tokens` large (4000) : le modèle raisonne
avant de répondre et ce raisonnement compte, à 200 la réponse arrivait vide.

**Arrivée à n'importe quel moment — `POST /api/join-table`** (ajouté le 11 déc.,
`server/pb_hooks/join-table.pb.js`, auth `participants`, corps `{ table?: N }`) :

- **QR code général** (sans `table`) : mission passée (`stage` ≠ `accueil` et
  ≠ `mission`) et pas de tablée → placé automatiquement par `pickIsland`
  (même module que `assign-island`, `lib/island.js` ; sans réponses, seul
  l'équilibrage décide : la tablée la moins remplie). Pendant l'accueil et la
  mission : `{ island: 0, waiting: true }`, on fait la mission d'abord.
  Idempotent : déjà placé → inchangé.
- **QR code d'une tablée** (`?t=3B` dans l'URL de l'app, `table` = numéro en
  base) : placé à cette tablée **à tout moment**, y compris pendant la
  mission, et **déplacé** s'il en avait déjà une autre. Tablée fermée
  (`> islands_count`) → 400. Le client retire `?t=` de l'adresse après
  traitement, pour qu'un rechargement ne rejoue pas le déplacement.
- `entry_done` n'est pas touché (il veut dire « a fini la mission »). Les
  règles d'API des propositions et du Pol' quiz ne lisent que `island`.
- Les QR codes se génèrent avec `node make-table-qrs.mjs` → `app/tables-qr.html`
  (lien dans l'onglet Tablées de la régie).

**Réassignation manuelle** (régie) : simple update du champ `island`.
Un écran listant les 10 îlots et leur remplissage suffit.

**`islands_count` est réglable.** À 30 personnes présentes, 10 îlots donnent des
groupes de 3 : la régie doit pouvoir descendre à 5 avant l'ouverture.

---

## 6. Décisions de conception à valider

Quatre points où j'ai tranché — dites-moi si vous voulez l'inverse.

1. **Pas de rôle « rapporteur ».** N'importe quel membre de l'îlot peut éditer
   les 2 propositions de son îlot (`island = @request.auth.island`). Ça évite
   un flux de revendication du rôle, et ça tolère la panne : si le téléphone du
   rapporteur meurt, son voisin continue. Le brief dit « accessible au
   rapporteur » — dans les faits, « accessible à l'îlot » est plus robuste.

2. **La consigne de connexion est calculée côté client**, sans stockage : on
   tire Q2 ou Q6, on affiche la question et la réponse donnée. Conforme au
   brief (« pas besoin de matching réel »).

3. **`skip` est enregistré** plutôt qu'ignoré, pour ne pas re-servir la même
   carte. Il est exclu des agrégats.

4. **Les libellés (annexes A et B) vivent dans le front**, pas en base — sauf
   les 6 énoncés graines, qui sont des lignes `statements` insérées au *seed*
   puisqu'ils doivent être indistinguables des propositions des îlots.

---

## 7. Dégradation

- **File d'attente locale.** Toute écriture qui échoue est mise en file dans
  `localStorage` et rejouée. Le wifi de la salle est le risque n°1 de la soirée,
  bien avant le code.
- **La projection garde son dernier état** en cas de perte de connexion : ne
  jamais afficher une page blanche ou une erreur sur grand écran. Afficher les
  derniers chiffres connus.
- ~~**Export papier.**~~ Retiré de la régie le 15 déc. (à la demande de Paul) :
  il n'y a plus de feuille imprimable des tablées et des énoncés. En cas de
  panne, les QR codes de tablées (`tables-qr.html`) restent le seul support
  papier.
- **`localStorage` est fragile** : navigation privée, effacement, changement
  d'appareil = nouvelle identité. Acceptable sur 2h30. À savoir, pas à corriger.

---

## 8. Sécurité

- La régie **doit** être derrière un vrai compte (`facilitators`), pas une URL
  obscure. Quelqu'un dans la salle trouvera `/app/regie` — c'est exactement le
  public qui a envie d'essayer.
- Le mot de passe des comptes `participants` est généré et stocké côté client :
  ce n'est pas un secret, c'est un jeton de continuité. Ne jamais y attacher
  quoi que ce soit de sensible.
- `createRule` ouvert sur `participants` = quelqu'un peut créer des comptes en
  masse. Le garde-fou est `entry_open`, qui referme la porte à 19h25. Suffisant
  pour une soirée ; insuffisant pour un déploiement permanent.

---

## 9. Ordre de construction suggéré

1. PocketBase déployé + `session` + les 3 pages qui lisent le stage. **Rien
   d'autre.** Vérifier que le temps réel arrive sur les 3 surfaces.
2. Compte anonyme + mission d'entrée + sauvegarde au fil de l'eau.
3. `entry_results` + écran de projection du miroir.
4. Hook d'assignation + écran d'îlot + réassignation régie.
5. Propositions + validation régie → injection dans `statements`.
6. Vote + `vote_results` + projection triée.
7. Feedback.
8. Console de régie complète (elle s'étoffe à chaque étape ; ne pas la
   construire d'un bloc au début).
9. **Répétition générale avec 5–10 téléphones réels.** Non négociable.

Les étapes 1 et 9 sont celles qu'on est tenté de sauter. Ce sont les deux qui
sauvent la soirée.
