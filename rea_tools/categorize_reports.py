import json

with open(r'rea_tools\matched_files.json', 'r') as f:
    files = json.load(f)

reports = [f for f in files if 'reports' in f.lower() and f.endswith('.bundle.js')]
print(f"Total Report Component Bundles: {len(reports)}")

report_names = set()
for r in reports:
    # Extract component name
    parts = r.split('_')
    for p in parts:
        if 'Report' in p or 'Statement' in p or 'Sheet' in p or 'DayBook' in p:
            report_names.add(p.replace('.bundle.js', '').replace('.tsx', '').replace('.jsx', ''))

print(f"Extracted Report Types ({len(report_names)}):")
for rn in sorted(report_names):
    print("  -", rn)
