import os
import re

extracted_dir = r"rea_tools\extracted"

terms = ['Day Book', 'GSTR-1', 'GSTR-2', 'Profit and Loss', 'Stock Summary', 'Balance Sheet', 'Bill By Bill', 'Bank Statement', 'Party Statement']

found_map = {}
for fname in os.listdir(extracted_dir):
    if fname.endswith('.bundle.js'):
        fpath = os.path.join(extracted_dir, fname)
        try:
            with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                matches = [t for t in terms if t.lower() in content.lower()]
                if matches:
                    found_map[fname] = matches
        except Exception:
            pass

print(f"Files containing report terms: {len(found_map)}")
for fn, m in list(found_map.items())[:10]:
    print(f"{fn[:60]}: {m}")
