import struct
import json
import os

asar_path = r"C:\Users\DEUS\AppData\Local\Programs\Vyaparapp\resources\app.asar"

with open(asar_path, 'rb') as f:
    header_raw = f.read(16)
    u1, total_size, json_size_with_padding, json_size = struct.unpack('<IIII', header_raw)
    print(f"total_size: {total_size}, json_size: {json_size}")
    
    header_json_bytes = f.read(json_size)
    header_json = json.loads(header_json_bytes.decode('utf-8'))

print("Root keys in app.asar:", list(header_json.get('files', {}).keys()))

# Save the directory manifest
with open(r'rea_tools\asar_manifest.json', 'w', encoding='utf-8') as out:
    json.dump(header_json, out, indent=2)

print("Saved asar_manifest.json!")

# Let's count files and list major directories
files_tree = header_json.get('files', {})

def count_and_list(node, path=""):
    items = []
    if 'files' in node:
        for name, child in node['files'].items():
            child_path = f"{path}/{name}" if path else name
            if 'files' in child:
                items.extend(count_and_list(child, child_path))
            else:
                items.append((child_path, child.get('size', 0)))
    return items

all_files = count_and_list(header_json)
print(f"Total files inside app.asar: {len(all_files)}")

# Print top directories
top_dirs = set(f[0].split('/')[0] for f in all_files if '/' in f[0])
print(f"Top-level dirs in asar: {top_dirs}")
