import type { CookieBoxPricingMode } from "./schemas";

export interface CookieBoxItem {
  id: number;
  name: string;
  description: string | null;
  capacity: number;
  pricingMode: CookieBoxPricingMode;
  fixedPriceCents: number;
  discountCents: number;
  maxPerFlavor: number | null;
  sortOrder: number;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CookieBoxListResponse {
  items: CookieBoxItem[];
}
