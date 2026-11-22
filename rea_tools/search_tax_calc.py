import os
import re

extracted_dir = r"rea_tools\extracted"

for fname in os.listdir(extracted_dir):
    if any(k in fname for k in ['bizLogic', 'salePurchaseContainer', 'shared-core']):
        fpath = os.path.join(extracted_dir, fname)
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            # find snippets with tax calculation
            matches = [m.start() for m in re.finditer(r'tax_amount\s*=', content)]
            if matches:
                print(f"=== {fname[:50]} (Found {len(matches)} matches) ===")
                for idx in matches[:3]:
                    print(content[max(0, idx - 100):min(len(content), idx + 200)])
                    print("-" * 50)
