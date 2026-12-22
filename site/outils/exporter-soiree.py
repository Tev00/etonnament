# Lit la base de l'app en lecture seule et écrit le résultat en JSON sur la sortie standard.
# Copié puis lancé sur le serveur par outils/exporter-soiree.sh : ne pas lancer ailleurs.
import sqlite3, json
db = sqlite3.connect('file:/opt/pocketbase/pb_data/data.db?mode=ro', uri=True)
db.row_factory = sqlite3.Row
out = {}
for t, q in [
  ('participants', 'select id, created, island, entry_done from participants'),
  ('entry', 'select participant, question, choice, created from entry_answers'),
  ('feedback', 'select participant, answers, created from feedback'),
  ('statements', 'select id, text, created from statements'),
  ('votes', 'select participant, statement, value, created, updated from votes'),
  ('propositions', 'select id, island, status, statement, problem, description, description_final, created from propositions'),
  ('session', 'select stage, islands_count, updated from session'),
]:
    out[t] = [dict(r) for r in db.execute(q)]
print(json.dumps(out, ensure_ascii=False))
