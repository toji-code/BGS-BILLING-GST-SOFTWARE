import json

with open(r'rea_tools\vyapar_db_schema.json') as f:
    s = json.load(f)

print("=== ALL KB_NAMES (PARTIES) COLUMNS ===")
for i, c in enumerate(s['kb_names']['columns']):
    print(f"{i+1:2d}. {c['name']:<30} | {c['type']:<15}")

print("\n=== ALL KB_ITEMS (PRODUCTS/SERVICES) COLUMNS ===")
for i, c in enumerate(s['kb_items']['columns']):
    print(f"{i+1:2d}. {c['name']:<30} | {c['type']:<15}")

print("\n=== ALL KB_FIRMS (COMPANY PROFILE) COLUMNS ===")
for i, c in enumerate(s['kb_firms']['columns']):
    print(f"{i+1:2d}. {c['name']:<30} | {c['type']:<15}")
