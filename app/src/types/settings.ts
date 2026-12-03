export interface SettingItem {
  setting_id?: number;
  setting_key: string;
  setting_value: string;
}

export type SettingsMap = Record<string, string>;

export interface DocumentPrefixConfig {
  voucher_type: number;
  label: string;
  prefix_val: string;
  sequence_num: number;
  setting_key: string;
}

export interface ForeignCurrencyConfig {
  code: string;
  name: string;
  symbol: string;
  rateToInr: number;
  decimals: number;
  isActive?: boolean;
}
