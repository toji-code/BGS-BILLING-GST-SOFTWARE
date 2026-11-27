export type UserRole = 'ADMIN' | 'BILLER' | 'ACCOUNTANT';

export interface User {
  user_id: number;
  username: string;
  role: UserRole;
  has_pin: boolean;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface CreateUserInput {
  username: string;
  role: UserRole;
  pin?: string;
}
