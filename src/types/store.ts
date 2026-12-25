export type ProductCategory =
  | 'Sacs & Cabas'
  | 'Vêtements'
  | 'Décoration'
  | 'Accessoires';

export type PaymentMethod = 'cod' | 'transfer';

export type CurrencyCode = 'XOF' | 'EUR' | 'USD' | 'CAD';

export interface CurrencyConfig {
  code: CurrencyCode;
  label: string;
  shortLabel: string;
  rateFromXof: number;
}

export interface YarnSwatch {
  id: string;
  name: string;
  hex: string;
  inStock: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  priceXof: number;
  availabilityLabel: string;
  craftHours: number;
  shortDescription: string;
  description: string;
  composition: string;
  dimensions: string;
  care: string;
  stitchName: string;
  image: string;
  imageAlt: string;
  swatches: YarnSwatch[];
  featuredRank: number;
}

export interface CartItem {
  productId: string;
  swatchId: string;
  quantity: number;
}

export interface ShippingDetails {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  postalCode: string;
  city: string;
  notes?: string;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  swatchName: string;
  swatchHex: string;
  unitPriceXof: number;
  quantity: number;
  image: string;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  status: string;
  paymentMethod: PaymentMethod;
  currencyCode: CurrencyCode;
  subtotalXof: number;
  shippingFeeXof: number;
  totalXof: number;
  shipping: ShippingDetails;
  items: OrderItemSnapshot[];
}

export interface CustomRequest {
  id: string;
  createdAt: string;
  status: string;
  creationType: string;
  preferredColor: string;
  budgetRange: string;
  fullName: string;
  email: string;
  details: string;
  /** Photo de référence (data URL compressée) ou URL ; optionnelle. */
  image?: string;
  /** Montant du devis (FCFA) saisi par l'admin. */
  quoteAmountXof?: number;
  /** Note / conditions du devis. */
  quoteNote?: string;
}
