import os
import re

extracted_dir = r"rea_tools\extracted"

for fname in os.listdir(extracted_dir):
    if 'dotenv' in fname or 'Constants' in fname or 'txn' in fname.lower():
        fpath = os.path.join(extracted_dir, fname)
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            # find SALE: or Sale:
            m = re.findall(r'(\b[A-Za-z_]+_TXN\b|\bTXN_[A-Za-z_]+\b|[A-Z_]+)\s*:\s*(\d+)', content)
            # filter for recognizable accounting txn terms
            txn_terms = [item for item in m if any(t in item[0] for t in ['SALE', 'PURCHASE', 'ESTIMATE', 'EXPENSE', 'ORDER', 'CHALLAN', 'RETURN'])]
            if txn_terms:
                print(f"=== {fname[:50]} ===")
                for k, v in set(txn_terms):
                    print(f"  {k}: {v}")
