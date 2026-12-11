/// <reference path="../pb_data/types.d.ts" />
//
// POST /api/suggest-table-constat   (auth : facilitators)
// corps : { island: N, theme?: "texte du thème de la tablée", overwrite?: bool }
//
// Pour UNE tablée : relit les constats que ses membres ont écrits à la
// question `p3_a` de la mission d'entrée (« quel est le problème le plus
// important sur ce thème ? »), demande à Claude de les SYNTHÉTISER en un seul
// constat, et l'écrit dans le champ « Le constat » (`problem`) de la première
// proposition en brouillon de la tablée. La proposition elle-même (`description`) n'est
// JAMAIS touchée : elle reste vide, c'est à la tablée de l'écrire.
//
//   · Pas encore de proposition pour cette tablée : on en crée une (brouillon).
//   · Une proposition existe et son constat est déjà rempli : on N'ÉCRASE PAS
//     (la tablée a peut-être déjà travaillé), sauf `overwrite: true`.
//   · Seule la première proposition encore BROUILLON est visée : une proposition
//     retenue ou écartée par la régie n'est jamais modifiée, même avec `overwrite`.
//
// Renvoie { island, count, constat, written, reason? }. La proposition est
// écrite par le DAO (règles d'API contournées) ; les téléphones de la tablée
// la reçoivent en direct, leur formulaire est abonné à `propositions`.
//
// Une tablée à la fois, pas toutes d'un coup : la régie lance les appels en
// parallèle, donc une tablée en échec n'empêche pas les autres.
//
// Les constats partent chez Anthropic SANS aucun identifiant (ni participant,
// ni nom de tablée : seulement le thème et les textes).
//
// Le texte d'instruction vit dans prompts/table-constat.txt, relu à chaque
// appel : on l'itère sur le serveur sans redémarrer PocketBase. Clé API :
// ANTHROPIC_API_KEY, comme pour summarize-votes.pb.js.

routerAdd('POST', '/api/suggest-table-constat', function (e) {
  // Déclarées ICI, pas en tête de fichier (VMs pré-chargées de PocketBase :
  // un `var` de portée module n'est pas fiable dans un callback de route).
  var QUESTION_KEY = 'p3_a';
  var MODEL = 'claude-sonnet-5-5';   // une phrase qui doit « coller » à des textes variés : on prend le modèle solide
  // Large : le modèle peut « réfléchir » avant de répondre, et ce raisonnement
  // compte dans max_tokens. À 200, certaines réponses arrivaient VIDES
  // (stop_reason max_tokens, constaté le 11 déc.). La longueur de la phrase est
  // bornée par le prompt et par MAX_SUGGESTION_CHARS, pas par ce plafond.
  var MAX_TOKENS = 4000;
  var MAX_CONSTATS = 80;             // largement au-dessus d'une tablée réelle
  var MAX_CONSTAT_CHARS = 700;
  var MAX_CONSTAT_OUT_CHARS = 400;   // filet : « pas trop long », quoi qu'en dise le modèle

  // Décodage UTF-8 du fichier de prompt ($os.readFile renvoie des octets) :
  // voir summarize-votes.pb.js pour le détail du piège.
  function utf8BytesToString(bytes) {
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var b0 = bytes[i++];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
      } else if ((b0 & 0xE0) === 0xC0) {
        var b1 = bytes[i++];
        out += String.fromCharCode(((b0 & 0x1F) << 6) | (b1 & 0x3F));
      } else if ((b0 & 0xF0) === 0xE0) {
        var b1e = bytes[i++], b2e = bytes[i++];
        out += String.fromCharCode(((b0 & 0x0F) << 12) | ((b1e & 0x3F) << 6) | (b2e & 0x3F));
      } else if ((b0 & 0xF8) === 0xF0) {
        var b1f = bytes[i++], b2f = bytes[i++], b3f = bytes[i++];
        var cp = ((b0 & 0x07) << 18) | ((b1f & 0x3F) << 12) | ((b2f & 0x3F) << 6) | (b3f & 0x3F);
        cp -= 0x10000;
        out += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF));
      }
    }
    return out;
  }

  function dedupeById(rows) {
    var seen = {};
    var out = [];
    rows.forEach(function (r) {
      if (seen[r.id]) return;
      seen[r.id] = true;
      out.push(r);
    });
    return out;
  }

  var apiKey = $os.getenv('ANTHROPIC_API_KEY');
  if (!apiKey) {
    return e.json(500, { message: 'ANTHROPIC_API_KEY absente de l’environnement du serveur.' });
  }

  try {
    var body = e.requestInfo().body || {};
    var island = parseInt(String(body.island), 10);
    if (!(island >= 1)) {
      throw new BadRequestError('`island` (numéro de tablée, ≥ 1) est requis.');
    }
    var overwrite = body.overwrite === true;
    var theme = typeof body.theme === 'string' ? body.theme.trim().slice(0, 200) : '';

    // Les participants de cette tablée, puis leurs réponses à p3_a. Deux
    // requêtes simples plutôt qu'une jointure : le filtre de relation sur
    // `participant.island` n'est pas fiable dans le DAO (voir les notes de
    // summarize-votes.pb.js), et ici les volumes sont minuscules.
    var members = dedupeById($app.findRecordsByFilter('participants', 'island = ' + island, '', 500, 0));
    var memberIds = {};
    members.forEach(function (m) { memberIds[m.id] = true; });

    var answers = dedupeById($app.findRecordsByFilter(
      'entry_answers', 'question = "' + QUESTION_KEY + '"', '', 5000, 0));

    var constats = [];
    answers.forEach(function (a) {
      if (!memberIds[a.getString('participant')]) return;
      var t = String(a.getString('choice') || '').replace(/\s+/g, ' ').trim();
      if (t.length >= 3) constats.push(t.slice(0, MAX_CONSTAT_CHARS));
    });
    constats = constats.slice(0, MAX_CONSTATS);

    if (!constats.length) {
      throw new BadRequestError('Aucun constat écrit pour cette tablée.');
    }

    var promptPath = __hooks + '/prompts/table-constat.txt';
    var instructions;
    try {
      instructions = utf8BytesToString($os.readFile(promptPath)).trim();
    } catch (readErr) {
      return e.json(500, { message: 'Prompt introuvable : ' + promptPath });
    }

    var userMessage = instructions +
      (theme ? '\n\nThème de la tablée : ' + theme : '') +
      '\n\nConstats des participants (' + constats.length + ') :\n' +
      constats.map(function (c, i) { return (i + 1) + '. ' + c; }).join('\n');

    var res;
    try {
      res = $http.send({
        url: 'https://api.anthropic.com/v1/messages',
        method: 'POST',
        timeout: 30,
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: MAX_TOKENS,
          messages: [{ role: 'user', content: userMessage }]
        })
      });
    } catch (httpErr) {
      return e.json(502, { message: 'Appel à l’API Anthropic échoué : ' + httpErr });
    }

    if (res.statusCode !== 200 || !res.json) {
      var apiMsg = res.json && res.json.error && res.json.error.message;
      return e.json(502, {
        message: 'Anthropic a répondu ' + res.statusCode + (apiMsg ? ' — ' + apiMsg : '')
      });
    }

    var block = (res.json.content || []).filter(function (b) { return b.type === 'text'; })[0];
    var constat = block && block.text ? block.text : '';
    // Une seule phrase/paragraphe : première ligne non vide, sans guillemets
    // ni balisage markdown de bord, longueur bornée.
    constat = constat.split('\n').map(function (l) { return l.trim(); })
      .filter(function (l) { return l.length; })[0] || '';
    constat = constat.replace(/^[\s"«»“”*_#>-]+|[\s"«»“”*_]+$/g, '');
    if (constat.length > MAX_CONSTAT_OUT_CHARS) {
      constat = constat.slice(0, MAX_CONSTAT_OUT_CHARS - 1).replace(/\s+\S*$/, '') + '…';
    }
    if (!constat) {
      var why = res.json.stop_reason || 'inconnue';
      console.error('suggest-table-constat: réponse vide, stop_reason =', why, JSON.stringify(res.json.content || []));
      return e.json(502, { message: 'Réponse Anthropic sans texte exploitable (stop_reason : ' + why + ').' });
    }

    // --- écriture dans la première proposition de la tablée ------------------
    // Dans une transaction : la tablée écrit en même temps (800 ms de débounce
    // côté téléphone), on relit donc la proposition au moment d'écrire.
    var outcome = { written: false, reason: '' };
    $app.runInTransaction(function (txApp) {
      var existing = dedupeById(txApp.findRecordsByFilter(
        'propositions', 'island = ' + island, 'created', 50, 0));
      // La cible est la première proposition encore BROUILLON : une proposition
      // retenue ou écartée par la régie ne bouge plus.
      var first = null;
      for (var k = 0; k < existing.length; k++) {
        if (existing[k].getString('status') === 'draft') { first = existing[k]; break; }
      }

      if (!first && !existing.length) {
        var col = txApp.findCollectionByNameOrId('propositions');
        var rec = new Record(col);
        rec.set('island', island);
        rec.set('status', 'draft');
        rec.set('problem', constat);
        rec.set('description', '');
        txApp.save(rec);
        outcome.written = true;
        return;
      }
      if (!first) {
        outcome.reason = 'toutes les propositions sont déjà retenues ou écartées';
        return;
      }
      if (first.getString('problem').trim() && !overwrite) {
        outcome.reason = 'constat déjà rempli par la tablée';
        return;
      }
      first.set('problem', constat);
      txApp.save(first);
      outcome.written = true;
    });

    return e.json(200, {
      island: island, count: constats.length, constat: constat,
      written: outcome.written, reason: outcome.reason
    });
  } catch (err) {
    var status = (err && err.status) || 500;
    var message = (err && err.message) || String(err);
    console.error('suggest-table-constat:', message, err && err.stack);
    return e.json(status, { message: message });
  }
}, $apis.requireAuth('facilitators'));
