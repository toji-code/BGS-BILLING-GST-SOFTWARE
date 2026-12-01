export type UserRole = 'OWNER' | 'ADMIN' | 'MANAGER' | 'BILLER' | 'ACCOUNTANT';
export type TwoFactorMethod = 'TOTP' | 'EMAIL';

export interface User {
  user_id: number;
  username: string;
  email?: string;
  role: UserRole;
  has_pin: boolean;
  has_password?: boolean;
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
  pin?: string;
}
