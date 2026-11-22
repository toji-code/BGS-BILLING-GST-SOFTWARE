import sqlite3
import json

db_path = r'C:\Users\DEUS\AppData\Roaming\Vyaparapp\BusinessNames\8088224416.vyp'
conn = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True)
cursor = conn.cursor()

# Get all tables
cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
tables = [r[0] for r in cursor.fetchall()]

print(f"Total Tables in Vyapar DB: {len(tables)}")

schema_info = {}
for tbl in tables:
    cursor.execute(f"PRAGMA table_info('{tbl}');")
    cols = cursor.fetchall()
    cursor.execute(f"SELECT COUNT(*) FROM '{tbl}';")
    row_count = cursor.fetchone()[0]
    schema_info[tbl] = {
        "columns": [{"cid": c[0], "name": c[1], "type": c[2], "notnull": c[3], "dflt_value": c[4], "pk": c[5]} for c in cols],
        "count": row_count
    }

with open(r'rea_tools\vyapar_db_schema.json', 'w') as f:
    json.dump(schema_info, f, indent=2)

print("\n--- Summary of Key Tables ---")
for tbl in sorted(tables):
    info = schema_info[tbl]
    print(f"Table: {tbl:<30} | Rows: {info['count']:<5} | Columns: {len(info['columns'])}")

conn.close()
