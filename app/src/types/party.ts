import { z } from 'zod';

export const GST_STATE_MAP: Record<string, string> = {
  '01': '01-Jammu & Kashmir',
  '02': '02-Himachal Pradesh',
  '03': '03-Punjab',
  '04': '04-Chandigarh',
  '05': '05-Uttarakhand',
  '06': '06-Haryana',
  '07': '07-Delhi',
  '08': '08-Rajasthan',
  '09': '09-Uttar Pradesh',
  '10': '10-Bihar',
  '11': '11-Sikkim',
  '12': '12-Arunachal Pradesh',
  '13': '13-Nagaland',
  '14': '14-Manipur',
  '15': '15-Mizoram',
  '16': '16-Tripura',
  '17': '17-Meghalaya',
  '18': '18-Assam',
  '19': '19-West Bengal',
  '20': '20-Jharkhand',
  '21': '21-Odisha',
  '22': '22-Chhattisgarh',
  '23': '23-Madhya Pradesh',
  '24': '24-Gujarat',
  '26': '26-Dadra & Nagar Haveli and Daman & Diu',
  '27': '27-Maharashtra',
  '29': '29-Karnataka',
  '30': '30-Goa',
  '31': '31-Lakshadweep',
  '32': '32-Kerala',
  '33': '33-Tamil Nadu',
  '34': '34-Puducherry',
  '35': '35-Andaman & Nicobar Islands',
  '36': '36-Telangana',
  '37': '37-Andhra Pradesh',
  '38': '38-Ladakh',
  '97': '97-Other Territory',
};

export const PartySchema = z.object({
  name_id: z.number().optional(),
  full_name: z.string().min(1, 'Party name is required'),
  phone_number: z.string().regex(/^[0-9]{10}$/, 'Phone number must be 10 digits').or(z.literal('')).optional(),
  email: z.string().email('Invalid email address').or(z.literal('')).optional(),
  amount: z.number().default(0.0), // Running balance: +ve = Receivable, -ve = Payable
  opening_balance: z.number().default(0.0),
  opening_balance_type: z.enum(['to_receive', 'to_pay']).default('to_receive'),
  address: z.string().optional(),
  pincode: z.string().regex(/^[0-9]{6}$/, 'PIN code must be 6 digits').or(z.literal('')).optional(),
  name_gstin_number: z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid 15-character GSTIN format').or(z.literal('')).optional(),
  gst_type: z.enum(['Unregistered', 'Regular', 'Composition', 'Overseas']).default('Unregistered'),
  name_state: z.string().default('29-Karnataka'),
  name_shipping_address: z.string().optional(),
  name_shipping_pincode: z.string().regex(/^[0-9]{6}$/, 'PIN code must be 6 digits').or(z.literal('')).optional(),
  name_type: z.number().default(1), // 1=Customer, 2=Supplier, 3=Both
  credit_limit: z.number().default(0),
  credit_limit_enabled: z.number().default(0), // 0=Disabled, 1=Enabled
  party_group_id: z.number().default(1),
  name_is_active: z.number().default(1),
  name_date_created: z.string().optional(),
  name_date_modified: z.string().optional(),
});

export type Party = z.infer<typeof PartySchema>;
export type PartyInput = z.input<typeof PartySchema>;

export interface PartyGroup {
  group_id: number;
  group_name: string;
  group_description?: string;
  created_at?: string;
}

export interface PartySummaryStats {
  totalToReceive: number;
  totalToPay: number;
  totalParties: number;
  customerCount: number;
  supplierCount: number;
}

export interface PartyFilter {
  search?: string;
  type?: number; // 0=All, 1=Customer, 2=Supplier
  group_id?: number;
}
