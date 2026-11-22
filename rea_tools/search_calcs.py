import os
import re

extracted_dir = r"rea_tools\extracted"

for fname in os.listdir(extracted_dir):
    if 'bizLogic' in fname or 'salePurchase' in fname:
        fpath = os.path.join(extracted_dir, fname)
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            # Find calculation functions
            funcs = re.findall(r'(?:calculate[A-Za-z0-9_]+|compute[A-Za-z0-9_]+|getTax[A-Za-z0-9_]+|getTotal[A-Za-z0-9_]+)\s*[:=]\s*function', content)
            print(f"{fname[:40]}: Found {len(funcs)} calc functions: {funcs[:15]}")
