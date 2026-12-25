import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { CustomRequest, OrderRecord, Product } from '../types/store';

export const OWNER_EMAIL = 'ed0172793@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
        })) || [],
    },
    operationType,
    path,
  };
  // Ne pas journaliser les PII client (adresse e-mail) dans la console.
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

// Short-lived session cache for /admins/{uid} grants (this collection is read-only for clients).
// Firestore rules remain the source of truth on every write.
const ADMIN_GRANT_TTL_MS = 5 * 60 * 1000;
const adminGrantCache = new Map<string, { granted: boolean; expiresAt: number }>();

export function isOwnerUser(user: User | null): boolean {
  if (!user) return false;
  return (
    user.emailVerified === true &&
    typeof user.email === 'string' &&
    user.email.toLowerCase() === OWNER_EMAIL.toLowerCase()
  );
}

/** Mirrors firestore.rules isAdmin(): verified owner email OR /admins/{uid} record. */
export async function checkAdminAccess(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (isOwnerUser(user)) return true;
  const cached = adminGrantCache.get(user.uid);
  if (cached && cached.expiresAt > Date.now()) return cached.granted;

  try {
    const snapshot = await getDoc(doc(db, 'admins', user.uid));
    const granted = snapshot.exists();
    adminGrantCache.set(user.uid, {
      granted,
      expiresAt: Date.now() + ADMIN_GRANT_TTL_MS,
    });
    return granted;
  } catch (error) {
    console.error('Admin access check failed:', error);
    return false;
  }
}

export function clearAdminAccessCache(uid?: string): void {
  if (uid) adminGrantCache.delete(uid);
  else adminGrantCache.clear();
}

export async function signInOwnerWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInOwnerWithPassword(
  email: string,
  password: string
): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function signOutOwner(): Promise<void> {
  const uid = auth.currentUser?.uid;
  await signOut(auth);
  clearAdminAccessCache(uid);
}

function sanitizeId(rawId: string, fallbackPrefix: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clampString(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function mapDocToProduct(id: string, data: Record<string, unknown>): Product {
  const swatchesRaw = Array.isArray(data.swatches) ? data.swatches : [];
  const swatches = swatchesRaw
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .slice(0, 10)
    .map((s, idx) => ({
      id: typeof s.id === 'string' ? s.id : `swatch-${idx}`,
      name: typeof s.name === 'string' ? s.name : `Coloris ${idx + 1}`,
      hex: typeof s.hex === 'string' ? s.hex : '#EDE6DB',
      inStock: typeof s.inStock === 'boolean' ? s.inStock : true,
    }));

  return {
    id: typeof data.id === 'string' ? data.id : id,
    name: typeof data.name === 'string' ? data.name : '',
    category: (data.category as Product['category']) || 'Sacs & Cabas',
    priceXof: typeof data.priceXof === 'number' ? data.priceXof : 0,
    availabilityLabel:
      typeof data.availabilityLabel === 'string'
        ? data.availabilityLabel
        : 'En stock',
    craftHours: typeof data.craftHours === 'number' ? data.craftHours : 1,
    shortDescription:
      typeof data.shortDescription === 'string' ? data.shortDescription : '',
    description: typeof data.description === 'string' ? data.description : '',
    composition: typeof data.composition === 'string' ? data.composition : '',
    dimensions: typeof data.dimensions === 'string' ? data.dimensions : '',
    care: typeof data.care === 'string' ? data.care : '',
    stitchName: typeof data.stitchName === 'string' ? data.stitchName : '',
    image: typeof data.image === 'string' ? data.image : '',
    imageAlt: typeof data.imageAlt === 'string' ? data.imageAlt : '',
    featuredRank:
      typeof data.featuredRank === 'number' ? data.featuredRank : 0,
    swatches:
      swatches.length > 0
        ? swatches
        : [{ id: 'defaut', name: 'Coloris unique', hex: '#EDE6DB', inStock: true }],
  };
}

function buildProductPayload(product: Product) {
  const safeSwatches = (product.swatches.length > 0
    ? product.swatches
    : [{ id: 'defaut', name: 'Coloris unique', hex: '#EDE6DB', inStock: true }]
  )
    .slice(0, 10)
    .map((s, idx) => ({
      id: sanitizeId(s.id || `swatch-${idx}`, 'swatch'),
      name: clampString(s.name, 60) || `Coloris ${idx + 1}`,
      hex: /^#[0-9a-fA-F]{3,8}$/.test(s.hex) ? s.hex : '#EDE6DB',
      inStock: Boolean(s.inStock),
    }));

  return {
    name: clampString(product.name, 120),
    category: product.category,
    priceXof: Math.min(50000000, Math.max(1, Math.round(product.priceXof))),
    availabilityLabel: clampString(product.availabilityLabel || 'En stock', 40),
    craftHours: Math.min(500, Math.max(1, Math.round(product.craftHours || 1))),
    shortDescription: clampString(
      product.shortDescription || product.description,
      240
    ),
    description: clampString(
      product.description || product.shortDescription,
      2000
    ),
    composition: clampString(product.composition, 200),
    dimensions: clampString(product.dimensions, 200),
    care: clampString(product.care, 300),
    stitchName: clampString(product.stitchName, 120),
    image: (product.image || '').slice(0, 400000),
    imageAlt: clampString(product.imageAlt || product.name, 300),
    swatches: safeSwatches,
    featuredRank: Math.min(10000, Math.max(0, Math.round(product.featuredRank || 0))),
  };
}

export function subscribeProducts(
  onData: (products: Product[]) => void,
  onError: (err: Error) => void
) {
  const path = 'products';
  const q = query(
    collection(db, path),
    orderBy('featuredRank', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) =>
        mapDocToProduct(snap.id, snap.data() as Record<string, unknown>)
      );
      onData(items);
    },
    (error) => {
      onError(error instanceof Error ? error : new Error(String(error)));
      console.error('Firestore products listener error:', error);
    }
  );
}

export async function saveProductToFirestore(
  product: Product,
  isNew: boolean,
  ownerUid: string
): Promise<Product> {
  const safeId = sanitizeId(product.id, 'creation');
  const path = `products/${safeId}`;
  const fields = buildProductPayload(product);

  try {
    if (isNew) {
      await setDoc(doc(db, 'products', safeId), {
        id: safeId,
        ...fields,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', safeId), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
    return { ...product, id: safeId, ...fields };
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteProductFromFirestore(
  productId: string
): Promise<void> {
  const safeId = sanitizeId(productId, 'creation');
  const path = `products/${safeId}`;
  try {
    await deleteDoc(doc(db, 'products', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultProducts(
  ownerUid: string,
  defaults: Product[]
): Promise<void> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    defaults.slice(0, 10).forEach((product, idx) => {
      const safeId = sanitizeId(product.id, 'creation');
      const fields = buildProductPayload({ ...product, featuredRank: idx + 1 });
      batch.set(doc(db, path, safeId), {
        id: safeId,
        ...fields,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOrderInFirestore(
  order: OrderRecord
): Promise<void> {
  const safeId = sanitizeId(order.id, 'AH');
  const path = `orders/${safeId}`;
  try {
    const subtotalXof = Math.round(order.subtotalXof);
    const shippingFeeXof = Math.round(order.shippingFeeXof);
    const totalXof = subtotalXof + shippingFeeXof;

    await setDoc(doc(db, 'orders', safeId), {
      id: safeId,
      status: 'Confirmée · En préparation',
      paymentMethod: order.paymentMethod,
      currencyCode: order.currencyCode,
      subtotalXof,
      shippingFeeXof,
      totalXof,
      shipping: {
        fullName: clampString(order.shipping.fullName, 120),
        email: clampString(order.shipping.email, 180),
        phone: clampString(order.shipping.phone, 40),
        address: clampString(order.shipping.address, 300),
        postalCode: clampString(order.shipping.postalCode, 24),
        city: clampString(order.shipping.city, 100),
        notes: clampString(order.shipping.notes, 500),
      },
      items: order.items.slice(0, 20).map((item) => ({
        productId: sanitizeId(item.productId, 'item'),
        name: clampString(item.name, 120),
        swatchName: clampString(item.swatchName, 60),
        swatchHex: item.swatchHex,
        unitPriceXof: Math.round(item.unitPriceXof),
        quantity: Math.max(1, Math.min(20, Math.round(item.quantity))),
        image: (item.image || '').startsWith('data:')
          ? ''
          : (item.image || '').slice(0, 500),
      })),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeAdminOrders(
  onData: (orders: OrderRecord[]) => void,
  onError: (err: Error) => void
) {
  const path = 'orders';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs.map((snap) => {
        const data = snap.data() as Record<string, unknown>;
        return {
          id: typeof data.id === 'string' ? data.id : snap.id,
          createdAt: timestampToIso(data.createdAt),
          status:
            typeof data.status === 'string'
              ? data.status
              : 'Confirmée · En préparation',
          paymentMethod: (data.paymentMethod as OrderRecord['paymentMethod']) || 'cod',
          currencyCode: (data.currencyCode as OrderRecord['currencyCode']) || 'XOF',
          subtotalXof: Number(data.subtotalXof || 0),
          shippingFeeXof: Number(data.shippingFeeXof || 0),
          totalXof: Number(data.totalXof || 0),
          shipping: data.shipping as OrderRecord['shipping'],
          items: Array.isArray(data.items)
            ? (data.items as OrderRecord['items'])
            : [],
        };
      });
      onData(orders);
    },
    (error) => {
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: string
): Promise<void> {
  const safeId = sanitizeId(orderId, 'AH');
  const path = `orders/${safeId}`;
  try {
    await updateDoc(doc(db, 'orders', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCustomRequestInFirestore(
  request: CustomRequest
): Promise<void> {
  const safeId = sanitizeId(request.id, 'DA');
  const path = `customRequests/${safeId}`;
  try {
    const image =
      typeof request.image === 'string' && request.image.length <= 400000
        ? request.image
        : '';
    await setDoc(doc(db, 'customRequests', safeId), {
      id: safeId,
      status: 'Reçue · Réponse sous 48 h',
      creationType: clampString(request.creationType, 80),
      preferredColor: clampString(request.preferredColor, 120),
      budgetRange: clampString(request.budgetRange, 80),
      fullName: clampString(request.fullName, 120),
      email: clampString(request.email, 180),
      details: clampString(request.details, 1500),
      image,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeAdminCustomRequests(
  onData: (requests: CustomRequest[]) => void,
  onError: (err: Error) => void
) {
  const path = 'customRequests';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((snap) => {
        const data = snap.data() as Record<string, unknown>;
        return {
          id: typeof data.id === 'string' ? data.id : snap.id,
          createdAt: timestampToIso(data.createdAt),
          status:
            typeof data.status === 'string'
              ? data.status
              : 'Reçue · Réponse sous 48 h',
          creationType:
            typeof data.creationType === 'string' ? data.creationType : '',
          preferredColor:
            typeof data.preferredColor === 'string' ? data.preferredColor : '',
          budgetRange:
            typeof data.budgetRange === 'string' ? data.budgetRange : '',
          fullName: typeof data.fullName === 'string' ? data.fullName : '',
          email: typeof data.email === 'string' ? data.email : '',
          details: typeof data.details === 'string' ? data.details : '',
          image: typeof data.image === 'string' ? data.image : '',
          quoteAmountXof: typeof data.quoteAmountXof === 'number' ? data.quoteAmountXof : undefined,
          quoteNote: typeof data.quoteNote === 'string' ? data.quoteNote : '',
        };
      });
      onData(list);
    },
    (error) => {
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function updateCustomRequestStatusInFirestore(
  requestId: string,
  status: string
): Promise<void> {
  const safeId = sanitizeId(requestId, 'DA');
  const path = `customRequests/${safeId}`;
  try {
    await updateDoc(doc(db, 'customRequests', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCustomRequestQuoteInFirestore(
  requestId: string,
  quote: { status: string; quoteAmountXof: number; quoteNote: string }
): Promise<void> {
  const safeId = sanitizeId(requestId, 'DA');
  const path = `customRequests/${safeId}`;
  try {
    await updateDoc(doc(db, 'customRequests', safeId), {
      status: quote.status,
      quoteAmountXof: Math.max(0, Math.round(quote.quoteAmountXof)),
      quoteNote: clampString(quote.quoteNote, 800),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}


// ---------------------------------------------------------------------------
// Site settings (fourchettes budget sur mesure)
// ---------------------------------------------------------------------------

export async function getBudgetOptionsFromFirestore(): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'customForm'));
    if (!snap.exists()) return [];
    const data = snap.data() as { budgetOptions?: unknown };
    if (!Array.isArray(data.budgetOptions)) return [];
    return data.budgetOptions
      .filter((v): v is string => typeof v === 'string')
      .map((v) => clampString(v, 80))
      .filter(Boolean)
      .slice(0, 12);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteSettings/customForm');
  }
}

export async function saveBudgetOptionsToFirestore(options: string[]): Promise<void> {
  const safe = options.map((v) => clampString(v, 80)).filter(Boolean).slice(0, 12);
  if (safe.length === 0) throw new Error('Ajoutez au moins une fourchette.');
  try {
    await setDoc(doc(db, 'siteSettings', 'customForm'), {
      budgetOptions: safe,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteSettings/customForm');
  }
}
