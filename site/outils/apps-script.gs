/**
 * Publication automatique du site etonnamment.fr depuis le Google Sheet « données du site ».
 *
 * Installation (une seule fois) — voir aussi site/LISEZMOI.md :
 *   1. Dans le Sheet : Extensions › Apps Script. Remplacer le contenu par ce fichier. Enregistrer.
 *   2. Recharger le Sheet : un menu « Site » apparaît.
 *   3. Site › Régler le lien de publication : coller le « build hook » Netlify
 *      (Netlify › Site configuration › Build & deploy › Build hooks › Add build hook).
 *   4. Site › Activer la publication automatique. Google demande une autorisation : accepter.
 *
 * Ensuite :
 *   - Toutes les 10 minutes, le script regarde si les onglets ont changé. Si oui, et que
 *     rien n'a bougé depuis le passage précédent (on attend la fin de la saisie), il demande
 *     à Netlify de reconstruire le site. Compter 1 à 2 minutes de construction.
 *   - Chaque nuit vers 4 h, une reconstruction a lieu de toute façon : une soirée de la
 *     veille passe ainsi d'« à venir » à « passée ».
 *   - Site › Publier maintenant : reconstruit tout de suite.
 *
 * Le lien de publication est gardé dans les propriétés du script, pas dans le code :
 * quelqu'un qui lit ce fichier (le dépôt est public) ne peut pas déclencher de publication.
 */

var ONGLETS = ['Rencontres', 'Propositions', 'Chiffres', 'Organisations', 'Equipe', 'Partenaires'];
var PROPS = PropertiesService.getScriptProperties();

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Site')
    .addItem('Publier maintenant', 'publierMaintenant')
    .addSeparator()
    .addItem('Régler le lien de publication', 'reglerLien')
    .addItem('Activer la publication automatique', 'activer')
    .addItem('Désactiver la publication automatique', 'desactiver')
    .addToUi();
}

function reglerLien() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Lien de publication', 'Colle le « build hook » Netlify (https://api.netlify.com/build_hooks/…) :', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var url = r.getResponseText().trim();
  if (!/^https:\/\/api\.netlify\.com\/build_hooks\/[A-Za-z0-9]+$/.test(url)) {
    ui.alert('Ce lien ne ressemble pas à un build hook Netlify. Rien n\'a été changé.');
    return;
  }
  PROPS.setProperty('BUILD_HOOK', url);
  ui.alert('Lien enregistré.');
}

function publierMaintenant() {
  var ok = declencher_('manuel');
  SpreadsheetApp.getUi().alert(ok
    ? 'Publication demandée. Le site sera à jour dans 1 à 2 minutes.'
    : 'Échec : vérifie le lien de publication (menu Site).');
}

function activer() {
  desactiver_();
  ScriptApp.newTrigger('verifier').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('publierChaqueNuit').timeBased().atHour(4).everyDays(1).inTimezone('Europe/Paris').create();
  PROPS.setProperty('EMPREINTE_PUBLIEE', empreinte_());
  SpreadsheetApp.getUi().alert('Publication automatique activée.');
}

function desactiver() {
  desactiver_();
  SpreadsheetApp.getUi().alert('Publication automatique désactivée. « Publier maintenant » reste disponible.');
}

/* Déclencheur toutes les 10 min : publie quand le contenu a changé puis s'est stabilisé. */
function verifier() {
  var e = empreinte_();
  var publiee = PROPS.getProperty('EMPREINTE_PUBLIEE');
  var precedente = PROPS.getProperty('EMPREINTE_PRECEDENTE');
  PROPS.setProperty('EMPREINTE_PRECEDENTE', e);
  if (e !== publiee && e === precedente) {
    if (declencher_('modification')) PROPS.setProperty('EMPREINTE_PUBLIEE', e);
  }
}

function publierChaqueNuit() {
  if (declencher_('quotidien')) PROPS.setProperty('EMPREINTE_PUBLIEE', empreinte_());
}

/* ---- interne ------------------------------------------------------------ */

function declencher_(motif) {
  var url = PROPS.getProperty('BUILD_HOOK');
  if (!url) return false;
  var res = UrlFetchApp.fetch(url + '?trigger_title=' + encodeURIComponent('Google Sheet (' + motif + ')'),
    { method: 'post', payload: '{}', contentType: 'application/json', muteHttpExceptions: true });
  return res.getResponseCode() < 300;
}

function empreinte_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var valeurs = ONGLETS.map(function (nom) {
    var f = ss.getSheetByName(nom);
    return f ? f.getDataRange().getDisplayValues() : null;
  });
  var octets = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(valeurs), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(octets);
}

function desactiver_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'verifier' || f === 'publierChaqueNuit') ScriptApp.deleteTrigger(t);
  });
}
