import struct
import json
import os

asar_path = r"C:\Users\DEUS\AppData\Local\Programs\Vyaparapp\resources\app.asar"

with open(r'rea_tools\asar_manifest.json', 'r', encoding='utf-8') as f:
    manifest = json.load(f)

# Find header size
with open(asar_path, 'rb') as f:
    header_raw = f.read(16)
    u1, total_size, json_size_with_padding, json_size = struct.unpack('<IIII', header_raw)

base_offset = 16 + total_size
print(f"base_offset: {base_offset}")

def read_asar_file(f_handle, node):
    offset = int(node['offset'])
    size = int(node['size'])
    f_handle.seek(base_offset + offset)
    return f_handle.read(size)

with open(asar_path, 'rb') as f:
    # Check if package.json exists in root
    if 'package.json' in manifest.get('files', {}):
        node = manifest['files']['package.json']
        print("package.json node:", node)
        pkg_data = read_asar_file(f, node)
        print("pkg_data bytes preview:", pkg_data[:100])
        print("pkg_data length:", len(pkg_data))
        # pkg_json = json.loads(pkg_data.decode('utf-8', errors='ignore'))
        print("Package Name:", pkg_json.get('name'))
        print("Package Version:", pkg_json.get('version'))
        print("Main:", pkg_json.get('main'))
        print("Dependencies:", list(pkg_json.get('dependencies', {}).keys())[:20])
        with open(r'rea_tools\extracted_package.json', 'w') as out:
            json.dump(pkg_json, out, indent=2)
    else:
        print("package.json not at root, looking for other key files...")
        root_files = list(manifest.get('files', {}).keys())
        bundle_files = [k for k in root_files if k.endswith('.bundle.js')]
        print(f"Found {len(bundle_files)} bundle.js files at root!")
        print("Sample bundles:", bundle_files[:10])
