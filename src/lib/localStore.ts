import {
  CartItem,
  CurrencyCode,
  CustomRequest,
  OrderRecord,
  PaymentMethod,
  Product,
  ProductCategory,
  ShippingDetails,
  YarnSwatch,
} from '../types/store';
import { CURRENCIES } from '../data/products';

/** Même contrainte que isValidEmail() dans firestore.rules. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CATEGORY_SET = new Set<ProductCategory>([
  'Sacs & Cabas',
  'Vêtements',
  'Décoration',
  'Accessoires',
]);
const CURRENCY_SET = new Set(CURRENCIES.map((c) => c.code));

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function str(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.slice(0, maxLen) : '';
}

function num(value: unknown, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : min;
}

function parseJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/** Lecture tolérante : un stockage local corrompu ou falsifié ne doit jamais faire planter la boutique. */
export function readCurrency(key: string): CurrencyCode {
  const raw = parseJson(key);
  return typeof raw === 'string' && CURRENCY_SET.has(raw as CurrencyCode)
    ? (raw as CurrencyCode)
    : 'XOF';
}

export function readCart(key: string): CartItem[] {
  const raw = parseJson(key);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .slice(0, 50)
    .map((item) => ({
      productId: str(item.productId, 128),
      swatchId: str(item.swatchId, 128),
      quantity: Math.round(num(item.quantity, 1, 10)),
    }))
    .filter((item) => item.productId && item.swatchId);
}

export function readFavorites(key: string): string[] {
  const raw = parseJson(key);
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id): id is string => typeof id === 'string').map((id) => id.slice(0, 128)))].slice(0, 100);
}

function readShipping(value: unknown): ShippingDetails {
  const ship = isRecord(value) ? value : {};
  return {
    fullName: str(ship.fullName, 120),
    email: str(ship.email, 180),
    phone: str(ship.phone, 40),
    address: str(ship.address, 300),
    postalCode: str(ship.postalCode, 24),
    city: str(ship.city, 100),
    notes: str(ship.notes, 500),
  };
}

export function parseOrders(raw: unknown): OrderRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .slice(0, 30)
    .map((order) => {
      const items = Array.isArray(order.items) ? order.items : [];
      return {
        id: str(order.id, 128),
        createdAt: str(order.createdAt, 40),
        status: str(order.status, 60),
        paymentMethod: (order.paymentMethod === 'transfer' ? 'transfer' : 'cod') as PaymentMethod,
        currencyCode: CURRENCY_SET.has(order.currencyCode as CurrencyCode)
          ? (order.currencyCode as CurrencyCode)
          : 'XOF',
        subtotalXof: num(order.subtotalXof, 0, 50000000),
        shippingFeeXof: num(order.shippingFeeXof, 0, 500000),
        totalXof: num(order.totalXof, 0, 50500000),
        shipping: readShipping(order.shipping),
        items: items.filter(isRecord).slice(0, 20).map((item) => ({
          productId: str(item.productId, 128),
          name: str(item.name, 120),
          swatchName: str(item.swatchName, 60),
          swatchHex: str(item.swatchHex, 9),
          unitPriceXof: num(item.unitPriceXof, 0, 50000000),
          quantity: Math.round(num(item.quantity, 1, 20)),
          image: str(item.image, 500),
        })),
      };
    })
    .filter((order) => order.id);
}

export function parseCustomRequests(raw: unknown): CustomRequest[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .slice(0, 30)
    .map((req) => ({
      id: str(req.id, 128),
      createdAt: str(req.createdAt, 40),
      status: str(req.status, 60),
      creationType: str(req.creationType, 80),
      preferredColor: str(req.preferredColor, 120),
      budgetRange: str(req.budgetRange, 80),
      fullName: str(req.fullName, 120),
      email: str(req.email, 180),
      details: str(req.details, 1500),
      image: str(req.image, 400000),
      quoteAmountXof: typeof req.quoteAmountXof === 'number' ? num(req.quoteAmountXof, 0, 50000000) : undefined,
      quoteNote: str(req.quoteNote, 800),
    }))
    .filter((req) => req.id);
}

export function readOrders(key: string): OrderRecord[] {
  return parseOrders(parseJson(key));
}

export function readCustomRequests(key: string): CustomRequest[] {
  return parseCustomRequests(parseJson(key));
}

const EMPTY_SHIPPING: ShippingDetails = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  postalCode: '',
  city: '',
  notes: '',
};

/** Ne conserve localement que les données nécessaires au suivi client (pas d'adresse, téléphone ni e-mail). */
export function stripOrderPiiForLocal(order: OrderRecord): OrderRecord {
  return {
    ...order,
    shipping: { ...EMPTY_SHIPPING, city: order.shipping.city },
    items: order.items.map((item) => ({ ...item, image: '' })),
  };
}

export function stripCustomPiiForLocal(request: CustomRequest): CustomRequest {
  // On garde la photo de référence localement (utile au client) mais pas les PII.
  return { ...request, fullName: '', email: '' };
}

/** Validation des données renvoyées par le catalogue avant tout ajout au panier. */
export function isValidSwatch(swatch: unknown): swatch is YarnSwatch {
  return (
    isRecord(swatch) &&
    typeof swatch.id === 'string' &&
    typeof swatch.name === 'string' &&
    typeof swatch.hex === 'string' &&
    typeof swatch.inStock === 'boolean'
  );
}

export function isValidCatalogProduct(product: unknown): product is Product {
  return (
    isRecord(product) &&
    typeof product.id === 'string' &&
    typeof product.name === 'string' &&
    CATEGORY_SET.has(product.category as ProductCategory) &&
    typeof product.priceXof === 'number' &&
    product.priceXof > 0 &&
    Array.isArray(product.swatches) &&
    product.swatches.every(isValidSwatch)
  );
}

export const DEFAULT_BUDGET_OPTIONS = [
  '25 000 - 45 000 FCFA',
  '45 000 - 80 000 FCFA',
  '80 000 - 140 000 FCFA',
  'Plus de 140 000 FCFA',
];

export function parseBudgetOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_BUDGET_OPTIONS];
  const options = value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().slice(0, 80))
    .filter(Boolean);
  return options.length > 0 ? Array.from(new Set(options)).slice(0, 12) : [...DEFAULT_BUDGET_OPTIONS];
}

export function readBudgetOptions(key: string): string[] {
  return parseBudgetOptions(parseJson(key));
}
