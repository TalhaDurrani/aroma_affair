import type { Category } from '@/lib/types';

/** How the house names its three categories in front of customers. */
export const FAMILY_LABEL: Record<Category, string> = {
  Women: 'Pour Femme',
  Men: 'Pour Homme',
  Unisex: 'Shared',
};

export const FAMILIES: Category[] = ['Women', 'Men', 'Unisex'];

export const isCategory = (v: unknown): v is Category =>
  v === 'Women' || v === 'Men' || v === 'Unisex';

/** "No. 07": catalogue numbering for a product's position in a list. */
export const catalogueNo = (i: number) => `No. ${String(i + 1).padStart(2, '0')}`;
