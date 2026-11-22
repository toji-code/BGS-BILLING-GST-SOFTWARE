import os
import re

extracted_dir = r"rea_tools\extracted"

for fname in os.listdir(extracted_dir):
    if 'dotenvx' in fname:
        fpath = os.path.join(extracted_dir, fname)
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            # Find the block where TXN_TYPE_SALE is defined
            idx = content.find('TXN_TYPE_SALE')
            if idx != -1:
                start = max(0, idx - 200)
                end = min(len(content), idx + 2500)
                print("=== FOUND TXN_TYPES BLOCK ===")
                print(content[start:end])
                break
