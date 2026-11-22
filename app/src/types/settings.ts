export interface SettingItem {
  setting_id?: number;
  setting_key: string;
  setting_value: string;
}

export type SettingsMap = Record<string, string>;
