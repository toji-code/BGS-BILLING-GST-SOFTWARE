export type CanonicalUserRole = 'OWNER' | 'MANAGER' | 'ACCOUNTANT' | 'COUNTER_BILLER';
export type UserRole = CanonicalUserRole | 'ADMIN' | 'BILLER';
export type TwoFactorMethod = 'TOTP' | 'EMAIL';

export interface User {
  user_id: number;
  username: string;
  email?: string;
  role: CanonicalUserRole;
  require_password: boolean;
  has_pin: boolean;
  has_password?: boolean;
  counter_terminal_name?: string;
  created_by_user_id?: number | null;
  two_factor_enabled?: boolean;
  two_factor_method?: TwoFactorMethod;
  email_verified?: boolean;
  last_login_at?: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface CreateUserInput {
  username: string;
  email?: string;
  password?: string;
  role: UserRole;
  require_password?: boolean;
  pin?: string;
  counter_terminal_name?: string;
  is_active?: number;
  created_by_user_id?: number | null;
}

export type ActivityActionType =
  | 'PAGE_VIEW'
  | 'FEATURE_CLICK'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'AUTH'
  | 'BACKUP'
  | 'EXPORT';

export interface ActivityLogRecord {
  log_id: number;
  user_id: number | null;
  user_name: string;
  user_role: string;
  action_type: ActivityActionType;
  module_name: string;
  description: string;
  entity_type?: string | null;
  entity_id?: string | null;
  metadata_json?: string | null;
  created_at: string;
}

export interface ActivityLogFilter {
  search?: string;
  userId?: number | null;
  role?: string;
  actionType?: string;
  moduleName?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}
