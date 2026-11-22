import json

with open(r'rea_tools\asar_manifest.json', 'r', encoding='utf-8') as f:
    manifest = json.load(f)

def collect_paths(node, current_path=""):
    paths = []
    if 'files' in node:
        for name, child in node['files'].items():
            subpath = f"{current_path}/{name}" if current_path else name
            if 'files' in child:
                paths.extend(collect_paths(child, subpath))
            else:
                paths.append((subpath, child.get('size', 0), child.get('offset', '0')))
    return paths

all_files = collect_paths(manifest)
print(f"Total files in asar archive: {len(all_files)}")

# Filter for Reports, UI, Billing, Tax, Settings
keywords = ['report', 'bill', 'sale', 'purchase', 'tax', 'gst', 'setting', 'party', 'item', 'inventory', 'account', 'invoice', 'dashboard', 'export', 'import', 'backup']
matched_files = [f for f in all_files if any(k in f[0].lower() for k in keywords)]
print(f"Matched key files: {len(matched_files)}")

# Print sample matches
with open(r'rea_tools\matched_files.json', 'w') as out:
    json.dump([f[0] for f in matched_files], out, indent=2)

print("Sample matched paths:")
for p, sz, off in matched_files[:30]:
    print(f"  {p:<80} ({sz:,} bytes)")
