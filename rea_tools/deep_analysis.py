import json
import os
import re

extracted_dir = r"rea_tools\extracted"

# 1. Inspect kb_settings from SQLite
import sqlite3
db_path = r'C:\Users\DEUS\AppData\Roaming\Vyaparapp\BusinessNames\8088224416.vyp'
conn = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True)
cur = conn.cursor()

cur.execute("SELECT setting_key, setting_value FROM kb_settings ORDER BY setting_key")
settings_rows = cur.fetchall()
settings_dict = {k: v for k, v in settings_rows}

print(f"Total settings extracted: {len(settings_dict)}")

# Group settings by category prefix
settings_by_category = {}
for k, v in settings_dict.items():
    prefix = k.split('_')[0] if '_' in k else 'general'
    settings_by_category.setdefault(prefix, {})[k] = v

with open(r'rea_tools\extracted_settings.json', 'w') as f:
    json.dump({"total": len(settings_dict), "categories": {k: len(v) for k, v in settings_by_category.items()}, "settings": settings_dict}, f, indent=2)

# 2. Inspect Tax Codes and Rates
cur.execute("SELECT * FROM kb_tax_code")
tax_cols = [d[0] for d in cur.description]
taxes = [dict(zip(tax_cols, row)) for row in cur.fetchall()]

cur.execute("SELECT * FROM kb_tax_mapping")
tax_map_cols = [d[0] for d in cur.description]
tax_mappings = [dict(zip(tax_map_cols, row)) for row in cur.fetchall()]

cur.execute("SELECT * FROM kb_item_units")
unit_cols = [d[0] for d in cur.description]
units = [dict(zip(unit_cols, row)) for row in cur.fetchall()]

cur.execute("SELECT * FROM other_accounts")
acct_cols = [d[0] for d in cur.description]
accounts = [dict(zip(acct_cols, row)) for row in cur.fetchall()]

with open(r'rea_tools\extracted_master_data.json', 'w') as f:
    json.dump({
        "taxes": taxes,
        "tax_mappings": tax_mappings,
        "units": units,
        "chart_of_accounts": accounts
    }, f, indent=2)

print(f"Extracted {len(taxes)} tax codes, {len(units)} units, {len(accounts)} system accounts.")

# 3. Search extracted bundles for transaction types, reports, routes, and calculations
bundle_files = [os.path.join(extracted_dir, f) for f in os.listdir(extracted_dir) if f.endswith('.bundle.js')]

# Search for transaction types constants
txn_types = set()
for bf in bundle_files:
    try:
        with open(bf, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            # Match TXN_TYPE or TransactionType
            matches = re.findall(r'(?:TXN_TYPE|TransactionType|transactionType)\.([A-Z0-9_]+)', content)
            txn_types.update(matches)
            # Match string enums
            matches_str = re.findall(r'["\'](?:SALE|PURCHASE|ESTIMATE|EXPENSE|PAYMENT_IN|PAYMENT_OUT|SALE_ORDER|PURCHASE_ORDER|DELIVERY_CHALLAN|SALE_RETURN|PURCHASE_RETURN)["\']', content)
            txn_types.update([m.strip('"\'') for m in matches_str])
    except Exception as e:
        pass

print(f"Extracted Transaction Types ({len(txn_types)}):", sorted(list(txn_types)))

conn.close()
