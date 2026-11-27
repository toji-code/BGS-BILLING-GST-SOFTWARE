import { AppRoute } from './route';

export type SearchCategory = 'party' | 'item' | 'voucher' | 'action';

export interface SearchResultItem {
  id: string | number;
  category: SearchCategory;
  title: string;
  subtitle: string;
  badge?: string;
  route?: AppRoute;
  payload?: any;
}
