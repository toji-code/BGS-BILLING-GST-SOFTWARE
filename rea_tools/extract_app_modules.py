import json
import os
import re

asar_path = r"C:\Users\DEUS\AppData\Local\Programs\Vyaparapp\resources\app.asar"
BASE_OFFSET = 1407464

with open(r'rea_tools\asar_manifest.json', 'r', encoding='utf-8') as f:
    manifest = json.load(f)

extracted_dir = r"rea_tools\extracted"
os.makedirs(extracted_dir, exist_ok=True)

def extract_file(f_in, node, out_path):
    offset = int(node['offset'])
    size = int(node['size'])
    f_in.seek(BASE_OFFSET + offset)
    data = f_in.read(size)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'wb') as f_out:
        f_out.write(data)
    return len(data)

# Let's find key files to extract
files = manifest.get('files', {})
extracted_files = []

with open(asar_path, 'rb') as f_in:
    for filename, node in files.items():
        if 'files' not in node: # It's a file
            # Extract JS bundles and key JSONs
            if any(k in filename for k in ['bundle.js', 'package.json', 'parser-data', 'config', 'schema']):
                out_path = os.path.join(extracted_dir, filename)
                sz = extract_file(f_in, node, out_path)
                extracted_files.append((filename, sz))

print(f"Extracted {len(extracted_files)} key application files!")
for fn, sz in sorted(extracted_files, key=lambda x: x[1], reverse=True)[:25]:
    print(f"  {fn:<70} ({sz:,} bytes)")
