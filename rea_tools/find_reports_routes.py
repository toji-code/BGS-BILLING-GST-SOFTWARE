import os
import re
import json

extracted_dir = r"rea_tools\extracted"

reports_found = []
menu_items = []

for fname in os.listdir(extracted_dir):
    if any(k in fname.lower() for k in ['report', 'menu', 'route', 'navigation']):
        fpath = os.path.join(extracted_dir, fname)
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            # Find report names
            reps = re.findall(r'(?:REPORT_[A-Z0-9_]+|reportName:\s*["\'][^"\']+["\']|reportId:\s*["\'][^"\']+["\'])', content)
            if reps:
                reports_found.extend(reps)
            # Find navigation items
            nav = re.findall(r'path:\s*["\'](/[^"\']+)["\']', content)
            if nav:
                menu_items.extend(nav)

print(f"Reports matches: {len(set(reports_found))}")
print("Sample reports:", list(set(reports_found))[:25])
print(f"Routes matches: {len(set(menu_items))}")
print("Sample routes:", list(set(menu_items))[:25])

# Also search for report constants in all bundles
all_rep_names = set()
for fname in os.listdir(extracted_dir):
    if fname.endswith('.bundle.js'):
        fpath = os.path.join(extracted_dir, fname)
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            r_matches = re.findall(r'["\']([A-Za-z0-9\s]+Report|GSTR-[0-9A-Z]+|GSTR[0-9A-Z]+|Profit and Loss|Balance Sheet|Day Book|Cash Flow|Stock Summary|Item Report by Party|Party Statement)["\']', content)
            all_rep_names.update(r_matches)

print("Identified Business Reports:", sorted(list(all_rep_names)))
