import os
import re

extracted_dir = r"rea_tools\extracted"

# Search for txn_type definitions
matches = []
for fname in os.listdir(extracted_dir):
    if fname.endswith('.bundle.js'):
        fpath = os.path.join(extracted_dir, fname)
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            # Search for txn_type == or txn_type: or TransactionTypes
            found = re.findall(r'(?:txn_type|transaction_type|TXN_TYPE)\s*[:=]\s*(\d+|"[^"]+"|{[^}]+})', content)
            if found:
                matches.extend(found[:10])
            # Check for enum like SALE: 1, PURCHASE: 2, etc.
            enum_matches = re.findall(r'(?:SALE|PURCHASE|ESTIMATE|EXPENSE|PAYMENT_IN|PAYMENT_OUT|SALE_ORDER|PURCHASE_ORDER|DELIVERY_CHALLAN|SALE_RETURN|PURCHASE_RETURN)\s*:\s*(\d+)', content)
            if enum_matches:
                print(f"Found enum in {fname[:40]}:", enum_matches[:10])

print("Sample matches:", matches[:20])
