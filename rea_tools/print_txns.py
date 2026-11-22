import json

with open(r'rea_tools\vyapar_db_schema.json') as f:
    s = json.load(f)

print("=== ALL KB_TRANSACTIONS COLUMNS ===")
for i, c in enumerate(s['kb_transactions']['columns']):
    print(f"{i+1:2d}. {c['name']:<35} | {c['type']:<15} | pk={c['pk']} notnull={c['notnull']}")
