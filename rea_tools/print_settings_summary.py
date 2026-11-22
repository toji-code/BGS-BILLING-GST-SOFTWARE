import json

with open(r'rea_tools\extracted_settings.json') as f:
    s = json.load(f)

print(f"Total Settings: {s['total']}")
print("\nSettings Categories and counts:")
for cat, cnt in sorted(s['categories'].items(), key=lambda x: x[1], reverse=True):
    print(f"  {cat:<25}: {cnt}")

print("\nSample Settings under key domains:")
domains = ['print', 'tax', 'item', 'party', 'invoice', 'backup', 'gst', 'user', 'discount', 'eway', 'einvoice']
for d in domains:
    matches = {k: v for k, v in s['settings'].items() if d in k.lower()}
    print(f"\n--- Domain: {d} ({len(matches)} keys) ---")
    for k, v in list(matches.items())[:8]:
        print(f"  {k} = {repr(v)}")
