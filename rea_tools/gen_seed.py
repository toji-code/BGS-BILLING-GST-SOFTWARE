import json
import os

master = json.load(open('rea_tools/extracted_master_data.json', encoding='utf-8'))
settings_data = json.load(open('rea_tools/extracted_settings.json', encoding='utf-8'))

clean_settings = settings_data.get('settings', settings_data)

os.makedirs('app/electron/db/seed', exist_ok=True)

out = []
out.append('// Auto-generated seed data for Core Billing Engine\n')
out.append('export interface TaxCodeSeed {')
out.append('  tax_code_id: number;')
out.append('  tax_code_name: string;')
out.append('  tax_rate: number;')
out.append('  tax_code_type: number;')
out.append('  tax_rate_type: number | null;')
out.append('}\n')

out.append('export interface TaxMappingSeed {')
out.append('  tax_mapping_id: number;')
out.append('  tax_mapping_group_id: number;')
out.append('  tax_mapping_code_id: number;')
out.append('}\n')

out.append('export interface UnitSeed {')
out.append('  unit_id: number;')
out.append('  unit_name: string;')
out.append('  unit_short_name: string;')
out.append('  unit_full_name_editable: number;')
out.append('  unit_deletable: number;')
out.append('}\n')

out.append(f'export const DEFAULT_TAXES: TaxCodeSeed[] = {json.dumps(master["taxes"], indent=2)};\n')
out.append(f'export const DEFAULT_TAX_MAPPINGS: TaxMappingSeed[] = {json.dumps(master["tax_mappings"], indent=2)};\n')
out.append(f'export const DEFAULT_UNITS: UnitSeed[] = {json.dumps(master["units"], indent=2)};\n')

payment_types = [
  {'payment_type_id': 1, 'payment_type_name': 'Cash', 'is_active': 1},
  {'payment_type_id': 2, 'payment_type_name': 'Cheque', 'is_active': 1},
  {'payment_type_id': 3, 'payment_type_name': 'Bank Transfer', 'is_active': 1},
  {'payment_type_id': 4, 'payment_type_name': 'UPI', 'is_active': 1},
  {'payment_type_id': 5, 'payment_type_name': 'Credit Card', 'is_active': 1},
  {'payment_type_id': 6, 'payment_type_name': 'Debit Card', 'is_active': 1}
]
out.append(f'export const DEFAULT_PAYMENT_TYPES = {json.dumps(payment_types, indent=2)};\n')

settings_list = [{'setting_key': k, 'setting_value': '' if v is None else str(v)} for k, v in clean_settings.items()]
out.append(f'export const DEFAULT_SETTINGS: {{ setting_key: string; setting_value: string }}[] = {json.dumps(settings_list, indent=2)};\n')

with open('app/electron/db/seed/default_data.ts', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))

print('default_data.ts generated successfully! File size:', len('\n'.join(out)))
