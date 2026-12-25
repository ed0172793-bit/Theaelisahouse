import { FormEvent, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  Heart,
  ImagePlus,
  MessageCircle,
  Palette,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  CartItem,
  CurrencyCode,
  CustomRequest,
  OrderRecord,
  PaymentMethod,
  Product,
  ProductCategory,
  ShippingDetails,
} from './types/store';
import {
  CATEGORIES,
  CLIENT_TESTIMONIAL,
  CRAFTSMANSHIP_STEPS,
  CURRENCIES,
  formatMoney,
  FREE_SHIPPING_THRESHOLD_XOF,
  HERO_IMAGE,
  PRODUCTS,
  STANDARD_SHIPPING_FEE_XOF,
  YARN_LIBRARY,
} from './data/products';
import { Header } from './components/Header';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { OrdersDrawer } from './components/OrdersDrawer';
import { AtelierAccessModal } from './components/AtelierAccessModal';
import { ResilientImage } from './components/ResilientImage';
import { StitchMotif } from './components/StitchMotif';
import { CategoryMarquee } from './components/effects/CategoryMarquee';
import { HeroBackdrop } from './components/effects/HeroBackdrop';
import { Reveal } from './components/effects/Reveal';
import {
  auth,
  checkAdminAccess,
  clearAdminAccessCache,
  deleteProductFromFirestore,
  saveProductToFirestore,
  seedDefaultProducts,
  signOutOwner,
  subscribeAdminCustomRequests,
  subscribeAdminOrders,
  subscribeProducts,
  getBudgetOptionsFromFirestore,
  saveBudgetOptionsToFirestore,
  testConnection,
  updateCustomRequestQuoteInFirestore,
  updateCustomRequestStatusInFirestore,
  updateOrderStatusInFirestore,
} from './lib/firebase';
import {
  DEFAULT_BUDGET_OPTIONS,
  EMAIL_PATTERN,
  isValidCatalogProduct,
  parseBudgetOptions,
  readCart,
  readCurrency,
  readCustomRequests,
  readFavorites,
  readOrders,
  saveJson,
  stripCustomPiiForLocal,
  stripOrderPiiForLocal,
} from './lib/localStore';
import { enqueuePendingSubmission, flushPendingSubmissions } from './lib/pendingSync';
import { compressImageFileForFirestore } from './components/admin/adminUtils';
import { openWhatsApp, WHATSAPP_NUMBER_DISPLAY } from './lib/whatsapp';

// Le back-office est chargé à la demande : la boutique publique reste plus légère.
const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);

const STORAGE_KEYS = {
  cart: 'aelisa_house_cart_v1',
  favorites: 'aelisa_house_favorites_v1',
  orders: 'aelisa_house_orders_v1',
  custom: 'aelisa_house_custom_v1',
  currency: 'aelisa_house_currency_v1',
};

function clearAtelierUrlHint(): void {
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  if (hash === '#atelier' || hash === '#admin' || params.has('atelier')) {
    params.delete('atelier');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }
}

type SortOption = 'featured' | 'price-asc' | 'price-desc';

const CUSTOM_CREATION_TYPES = [
  { value: 'Sac ou cabas', label: 'Sac ou cabas', note: 'Shopping, sortie, quotidien' },
  { value: 'Cardigan ou vêtement', label: 'Vêtement', note: 'Cardigan, top, gilet' },
  { value: 'Plaid ou décoration', label: 'Déco', note: 'Plaid, coussin, déco' },
  { value: 'Accessoire ou cadeau', label: 'Accessoire', note: 'Pochette, bonnet, cadeau' },
] as const;

const COLOR_SUGGESTIONS = [
  { name: 'Crème vanille', hex: '#EDE6DB' },
  { name: 'Rose poudré', hex: '#DFBAC4' },
  { name: 'Bois de rose', hex: '#9F3E60' },
  { name: 'Lilas pâle', hex: '#CEC3D8' },
  { name: 'Vert mousse', hex: '#5E7A6A' },
  { name: 'Caramel doux', hex: '#D8C29D' },
  { name: 'Blanc naturel', hex: '#F6F1EA' },
  { name: 'Terracotta', hex: '#C97B63' },
];

const INITIAL_CUSTOM_FORM = {
  creationType: 'Sac ou cabas',
  preferredColor: '',
  budgetIndex: 1,
  fullName: '',
  email: '',
  sizeDetails: '',
  occasion: '',
  details: '',
  image: '',
};

export default function App() {
  const [currency, setCurrency] = useState<CurrencyCode>(() =>
    readCurrency(STORAGE_KEYS.currency)
  );

  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [isCatalogSeeded, setIsCatalogSeeded] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [adminAuthorized, setAdminAuthorized] = useState(false);
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminCustomRequests, setAdminCustomRequests] = useState<CustomRequest[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => readCart(STORAGE_KEYS.cart));
  const [favorites, setFavorites] = useState<string[]>(() =>
    readFavorites(STORAGE_KEYS.favorites)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readOrders(STORAGE_KEYS.orders)
  );
  const [customRequests, setCustomRequests] = useState<CustomRequest[]>(() =>
    readCustomRequests(STORAGE_KEYS.custom)
  );

  const [selectedCategory, setSelectedCategory] = useState<
    'Tout' | ProductCategory
  >('Tout');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isAtelierOpen, setIsAtelierOpen] = useState(false);
  const [isAtelierAccessOpen, setIsAtelierAccessOpen] = useState(false);
  const [ordersInitialTab, setOrdersInitialTab] = useState<
    'orders' | 'favorites' | 'custom'
  >('orders');

  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const [customForm, setCustomForm] = useState(INITIAL_CUSTOM_FORM);
  const [customError, setCustomError] = useState('');
  const [customImageLoading, setCustomImageLoading] = useState(false);
  const [customMoreOpen, setCustomMoreOpen] = useState(false);
  const [lastCustomRef, setLastCustomRef] = useState<string | null>(null);
  const [lastCustomWhatsAppMessage, setLastCustomWhatsAppMessage] = useState<string>('');
  const [budgetOptions, setBudgetOptions] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('THEAELISA_CUSTOM_BUDGET_OPTIONS_V1');
      const parsed = raw ? parseBudgetOptions(JSON.parse(raw)) : [];
      return parsed.length > 0 ? parsed : [...DEFAULT_BUDGET_OPTIONS];
    } catch {
      return [...DEFAULT_BUDGET_OPTIONS];
    }
  });

  useEffect(() => {
    setCustomForm((f) => ({
      ...f,
      budgetIndex: Math.min(f.budgetIndex, Math.max(0, budgetOptions.length - 1)),
    }));
  }, [budgetOptions.length]);

  // Boot Firestore connectivity check and real-time public catalog listener
  useEffect(() => {
    void testConnection();
    void getBudgetOptionsFromFirestore()
      .then((opts) => {
        if (opts.length > 0) {
          setBudgetOptions(opts);
          try { localStorage.setItem('THEAELISA_CUSTOM_BUDGET_OPTIONS_V1', JSON.stringify(opts)); } catch { /* ignore */ }
        }
      })
      .catch(() => {
        // garde les options locales par dǸfaut
      });

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      clearAdminAccessCache();
      setCurrentUser(user);
    });

    const unsubscribeProducts = subscribeProducts(
      (liveProducts) => {
        const safeProducts = liveProducts.filter(isValidCatalogProduct);
        if (safeProducts.length > 0) {
          setProducts(safeProducts);
          setIsCatalogSeeded(true);
        } else {
          setProducts(PRODUCTS);
          setIsCatalogSeeded(false);
        }
      },
      () => {
        setToast({
          message: 'Connexion temps réel interrompue, affichage local temporaire.',
        });
      }
    );

    return () => {
      unsubscribeAuth();
      unsubscribeProducts();
    };
  }, []);

  // Mirrors firestore.rules isAdmin(): verified owner email OR /admins/{uid} record
  useEffect(() => {
    let cancelled = false;
    void checkAdminAccess(currentUser).then((allowed) => {
      if (!cancelled) setAdminAuthorized(allowed);
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  // Subscribe to incoming orders & custom requests only when an authorized admin is signed in
  const ownerAuthorized = adminAuthorized;
  const currentUid = currentUser?.uid ?? null;

  useEffect(() => {
    if (!ownerAuthorized || !currentUid) {
      setAdminOrders([]);
      setAdminCustomRequests([]);
      return;
    }

    const unsubOrders = subscribeAdminOrders(
      (liveOrders) => setAdminOrders(liveOrders),
      (err) => console.error('Admin orders listener error:', err)
    );
    const unsubCustom = subscribeAdminCustomRequests(
      (liveRequests) => setAdminCustomRequests(liveRequests),
      (err) => console.error('Admin custom requests listener error:', err)
    );

    return () => {
      unsubOrders();
      unsubCustom();
    };
  }, [ownerAuthorized, currentUid]);

  // Synchronise automatiquement les commandes/devis restés en attente hors ligne.
  useEffect(() => {
    let cancelled = false;
    const syncNow = async () => {
      const synced = await flushPendingSubmissions();
      if (!cancelled && synced.length > 0) {
        setToast({
          message: `${synced.length} envoi${synced.length > 1 ? 's' : ''} en attente synchronisé${synced.length > 1 ? 's' : ''} avec l’atelier.`,
        });
      }
    };
    void syncNow();
    window.addEventListener('online', syncNow);
    return () => {
      cancelled = true;
      window.removeEventListener('online', syncNow);
    };
  }, []);

  useEffect(() => {
    saveJson(STORAGE_KEYS.currency, currency);
  }, [currency]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.cart, cart);
  }, [cart]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.favorites, favorites);
  }, [favorites]);

  useEffect(() => {
    // Les coordonnées complètes restent uniquement dans Firestore (admin).
    saveJson(STORAGE_KEYS.orders, orders.map(stripOrderPiiForLocal));
  }, [orders]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.custom, customRequests.map(stripCustomPiiForLocal));
  }, [customRequests]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Private admin access via #atelier, #admin, ?atelier, or Ctrl+Shift+A / Cmd+Shift+A
  useEffect(() => {
    const requestPrivateAtelier = () => {
      if (ownerAuthorized) {
        setIsAtelierOpen(true);
      } else {
        setIsAtelierAccessOpen(true);
      }
    };

    const checkUrlTrigger = () => {
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (hash === '#atelier' || hash === '#admin' || params.has('atelier')) {
        requestPrivateAtelier();
      }
    };

    checkUrlTrigger();
    window.addEventListener('hashchange', checkUrlTrigger);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === 'a'
      ) {
        event.preventDefault();
        requestPrivateAtelier();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('hashchange', checkUrlTrigger);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [ownerAuthorized]);

  const closeProductModal = useCallback(() => setSelectedProduct(null), []);
  const closeCartDrawer = useCallback(() => setIsCartOpen(false), []);
  const closeOrdersDrawer = useCallback(() => setIsOrdersOpen(false), []);
  const closeAtelierAccess = useCallback(() => {
    setIsAtelierAccessOpen(false);
    clearAtelierUrlHint();
  }, []);
  const unlockAtelier = useCallback(() => {
    setAdminAuthorized(true);
    setIsAtelierAccessOpen(false);
    setIsAtelierOpen(true);
  }, []);
  const closeAdmin = useCallback(() => {
    setIsAtelierOpen(false);
    clearAtelierUrlHint();
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'Tout' || product.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        product.name.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.shortDescription.toLowerCase().includes(query) ||
        product.composition.toLowerCase().includes(query)
      );
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.priceXof - b.priceXof);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.priceXof - a.priceXof);
    } else {
      sorted.sort((a, b) => a.featuredRank - b.featuredRank);
    }
    return sorted;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const showCustomCardInGrid =
    selectedCategory === 'Tout' &&
    searchQuery.trim() === '' &&
    filteredProducts.length % 3 === 2;

  const handleSaveProduct = async (saved: Product, isNew: boolean) => {
    if (!adminAuthorized) {
      throw new Error('Non autorisé');
    }
    const savedDoc = await saveProductToFirestore(
      { ...saved, featuredRank: isNew ? 0 : saved.featuredRank },
      isNew,
      currentUser?.uid ?? 'local-admin'
    );
    if (selectedProduct && selectedProduct.id === savedDoc.id) {
      setSelectedProduct(savedDoc);
    }
    setToast({
      message: isNew
        ? `« ${savedDoc.name} » publié en temps réel.`
        : `« ${savedDoc.name} » mis à jour sur tous les appareils.`,
    });
  };

  const handleDeleteProduct = async (productId: string) => {
    const removed = products.find((p) => p.id === productId);
    await deleteProductFromFirestore(productId);
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    setFavorites((prev) => prev.filter((id) => id !== productId));
    if (selectedProduct?.id === productId) setSelectedProduct(null);
    if (removed) {
      setToast({
        message: `« ${removed.name} » retiré pour toutes les visiteuses.`,
      });
    }
  };

  const handleSeedDefaults = async () => {
    if (!adminAuthorized) return;
    await seedDefaultProducts(currentUser?.uid ?? 'local-admin', PRODUCTS);
    setToast({
      message: 'Les 5 modèles de départ sont maintenant synchronisés en temps réel.',
    });
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    await updateOrderStatusInFirestore(orderId, status);
    setToast({
      message: `Statut de ${orderId} mis à jour.`,
    });
  };

  const handleUpdateCustomStatus = async (requestId: string, status: string) => {
    await updateCustomRequestStatusInFirestore(requestId, status);
    setToast({
      message: `Statut du devis ${requestId} mis à jour.`,
    });
  };

  const handleAddToCart = (
    productId: string,
    swatchId: string,
    quantity = 1
  ) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    setCart((prev) => {
      const existing = prev.find(
        (item) => item.productId === productId && item.swatchId === swatchId
      );
      if (existing) {
        return prev.map((item) =>
          item.productId === productId && item.swatchId === swatchId
            ? { ...item, quantity: Math.min(10, item.quantity + quantity) }
            : item
        );
      }
      return [...prev, { productId, swatchId, quantity }];
    });

    setRecentlyAddedId(productId);
    window.setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === productId ? null : curr));
    }, 1400);

    setToast({
      message: `${product.name} ajouté au panier.`,
      actionLabel: 'Voir le panier',
      onAction: () => {
        setToast(null);
        setIsCartOpen(true);
      },
    });
  };

  const handleUpdateQuantity = (
    productId: string,
    swatchId: string,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.swatchId === swatchId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, swatchId: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.swatchId === swatchId)
      )
    );
  };

  const handleToggleFavorite = (productId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      const next = exists
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      setToast({
        message: exists
          ? 'Création retirée de vos favoris.'
          : 'Création enregistrée dans vos favoris.',
        actionLabel: 'Voir',
        onAction: () => {
          setToast(null);
          setOrdersInitialTab('favorites');
          setIsOrdersOpen(true);
        },
      });
      return next;
    });
  };

  const retryPendingSync = useCallback(async () => {
    const synced = await flushPendingSubmissions();
    setToast(
      synced.length > 0
        ? {
            message: `${synced.length} envoi${synced.length > 1 ? 's' : ''} transmis${synced.length > 1 ? 's' : ''} à l’atelier.`,
          }
        : {
            message: 'Transmission toujours impossible : vos envois restent en attente sur cet appareil.',
          }
    );
  }, []);

  const handlePlaceOrder = (
    shipping: ShippingDetails,
    paymentMethod: PaymentMethod
  ): OrderRecord => {
    const snapshots = cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const swatch =
          product.swatches.find((s) => s.id === item.swatchId) ||
          product.swatches[0];
        return {
          productId: product.id,
          name: product.name,
          swatchName: swatch.name,
          swatchHex: swatch.hex,
          unitPriceXof: product.priceXof,
          quantity: item.quantity,
          // Les photos uploadées par l'admin sont des data URLs lourdes : ne pas les dupliquer dans la commande.
          image: product.image.length <= 500 ? product.image : '',
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    const subtotalXof = snapshots.reduce(
      (sum, entry) => sum + entry.unitPriceXof * entry.quantity,
      0
    );
    const shippingFeeXof =
      subtotalXof >= FREE_SHIPPING_THRESHOLD_XOF
        ? 0
        : STANDARD_SHIPPING_FEE_XOF;
    const uniqueCode = `${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    const newOrder: OrderRecord = {
      id: `AH-${uniqueCode}`,
      createdAt: new Date().toISOString(),
      status: 'Confirmée · En préparation',
      paymentMethod,
      currencyCode: currency,
      subtotalXof,
      shippingFeeXof,
      totalXof: subtotalXof + shippingFeeXof,
      shipping: {
        ...shipping,
        notes: shipping.notes || '',
        postalCode: shipping.postalCode || '',
      },
      items: snapshots,
    };

    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    // Enfile avant l'envoi : une coupure réseau ne peut plus faire perdre la commande.
    enqueuePendingSubmission({ kind: 'order', record: newOrder });
    void flushPendingSubmissions().then((synced) => {
      if (
        synced.some(
          (item) => item.kind === 'order' && item.record.id === newOrder.id
        )
      ) {
        return;
      }
      setToast({
        message: `Commande ${newOrder.id} enregistrée sur cet appareil, en attente d’envoi à l’atelier.`,
        actionLabel: 'Réessayer',
        onAction: () => {
          setToast(null);
          void retryPendingSync();
        },
      });
    });
    return newOrder;
  };

  const handleCustomSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (
      !customForm.fullName.trim() ||
      !customForm.email.trim() ||
      !customForm.details.trim()
    ) {
      setCustomError(
        'Merci de préciser votre nom, votre e-mail et quelques détails sur la pièce souhaitée.'
      );
      return;
    }
    if (!EMAIL_PATTERN.test(customForm.email.trim())) {
      setCustomError('Veuillez saisir une adresse e-mail valide.');
      return;
    }

    setCustomError('');
    const ref = `DA-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    const budgetLabel = budgetOptions[customForm.budgetIndex] || budgetOptions[0];
    const composedDetails = [
      customForm.sizeDetails.trim() ? `Taille / dimensions : ${customForm.sizeDetails.trim()}` : '',
      customForm.occasion.trim() ? `Occasion / délai : ${customForm.occasion.trim()}` : '',
      customForm.details.trim(),
    ].filter(Boolean).join('\n');

    const newRequest: CustomRequest = {
      id: ref,
      createdAt: new Date().toISOString(),
      status: 'Reçue · Réponse sous 48 h',
      creationType: customForm.creationType,
      preferredColor: customForm.preferredColor,
      budgetRange: budgetLabel,
      fullName: customForm.fullName,
      email: customForm.email,
      details: composedDetails,
      image: customForm.image || '',
    };

    const whatsAppMessage = [
      'Bonjour Theaelisahouse ✨',
      `Je souhaite faire une demande sur mesure (*${ref}*).`,
      '',
      '*Ma demande*',
      `Type de création : ${newRequest.creationType}`,
      `Couleurs souhaitées : ${newRequest.preferredColor || 'À préciser ensemble'}`,
      `Budget estimé : ${newRequest.budgetRange}`,
      ...(customForm.sizeDetails.trim() ? [`Taille / dimensions : ${customForm.sizeDetails.trim()}`] : []),
      ...(customForm.occasion.trim() ? [`Occasion / délai : ${customForm.occasion.trim()}`] : []),
      '',
      '*Mes coordonnées*',
      `Nom : ${newRequest.fullName}`,
      `E-mail : ${newRequest.email}`,
      '',
      '*Détails du projet*',
      customForm.details.trim(),
      ...(customForm.image ? ['', '📷 J’ai une photo de référence du modèle (je vous l’envoie juste après ce message).'] : []),
      '',
      'Merci beaucoup.',
    ].join('\n');

    setCustomRequests((prev) => [newRequest, ...prev]);
    setLastCustomRef(ref);
    setLastCustomWhatsAppMessage(whatsAppMessage);
    setCustomForm(INITIAL_CUSTOM_FORM);
    openWhatsApp(whatsAppMessage);
    enqueuePendingSubmission({ kind: 'custom', record: newRequest });
    void flushPendingSubmissions().then((synced) => {
      if (
        synced.some(
          (item) => item.kind === 'custom' && item.record.id === ref
        )
      ) {
        return;
      }
      setToast({
        message: `Demande ${ref} enregistrée sur cet appareil, en attente d’envoi à l’atelier.`,
        actionLabel: 'Réessayer',
        onAction: () => {
          setToast(null);
          void retryPendingSync();
        },
      });
    });
  };



  const handleSaveBudgetOptions = async (options: string[]) => {
    if (!adminAuthorized) return;
    const safe = options.map((v) => v.trim()).filter(Boolean).slice(0, 12);
    if (safe.length === 0) throw new Error('Ajoutez au moins une fourchette.');
    await saveBudgetOptionsToFirestore(safe);
    setBudgetOptions(safe);
    try { localStorage.setItem('THEAELISA_CUSTOM_BUDGET_OPTIONS_V1', JSON.stringify(safe)); } catch { /* ignore */ }
  };
  const handleUpdateCustomQuote = async (
    requestId: string,
    quote: { status: string; quoteAmountXof: number; quoteNote: string }
  ) => {
    if (!adminAuthorized) return;
    const previous = adminCustomRequests;
    setAdminCustomRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, ...quote } : r))
    );
    try {
      await updateCustomRequestQuoteInFirestore(requestId, quote);
      setCustomRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, ...quote } : r))
      );
    } catch (error) {
      setAdminCustomRequests(previous);
      throw error;
    }
  };
  const openOrdersDrawer = (tab: 'orders' | 'favorites' | 'custom') => {
    setOrdersInitialTab(tab);
    setIsOrdersOpen(true);
  };

  return (
    <div id="accueil" className="min-h-screen flex flex-col bg-[#FDF8F9] text-[#35232A]">
      <Header
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenOrders={() => openOrdersDrawer('orders')}
      />

      <main className="flex-1">
        {/* Section 1: Storefront Hero */}
        <section className="relative max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20 overflow-hidden">
          <HeroBackdrop />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Editorial Column */}
            <div className="lg:col-span-5 flex flex-col justify-center gap-6">
              <p className="animate-fade-up text-xs text-[#705660] tracking-wide">
                Theaelisahouse · Créations crochetées à la main
              </p>

              <h1 className="animate-fade-up [animation-delay:100ms] font-display text-[clamp(2.35rem,4vw,3.65rem)] leading-[1.08] font-normal tracking-tight text-[#35232A] balance-text">
                Pièces au crochet{' '}
                <span className="relative inline-block whitespace-normal sm:whitespace-nowrap">
                  <em className="italic text-[#9F3E60]">faites avec douceur</em>
                  <svg
                    className="pointer-events-none absolute -bottom-2 left-0 h-3 w-full animate-fade-up [animation-delay:500ms]"
                    viewBox="0 0 300 12"
                    preserveAspectRatio="none"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2,8 C 60,2 100,10 150,6 C 200,2 240,9 298,4"
                      stroke="url(#atelierSquiggle)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <defs>
                      <linearGradient id="atelierSquiggle" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#E7B7C6" />
                        <stop offset="100%" stopColor="#9F3E60" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
                , en petites séries.
              </h1>

              <p className="animate-fade-up [animation-delay:200ms] text-[16px] leading-[1.65] text-[#705660] max-w-[46ch]">
                Cabas délicats, mailles féminines et accessoires façonnés à la
                main avec des fils doux et lumineux — affichés en FCFA avec
                conversion instantanée vers d’autres devises.
              </p>

              <div className="animate-fade-up [animation-delay:300ms] flex flex-wrap items-center gap-5 pt-2">
                <a
                  href="#boutique"
                  className="group inline-flex items-center gap-2 px-6 py-3 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse shadow-[0_6px_18px_rgba(159,62,96,0.18)] hover:bg-[#82314D] hover:shadow-[0_10px_24px_rgba(159,62,96,0.24)] transition-tactile whitespace-nowrap"
                >
                  <span>Découvrir la boutique</span>
                  <ArrowRight
                    className="w-4 h-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </a>

                <a
                  href="#sur-mesure"
                  className="text-sm font-medium text-[#35232A] underline underline-offset-8 decoration-[#9F3E60]/55 hover:decoration-[#9F3E60] transition-tactile whitespace-nowrap"
                >
                  Commander sur mesure
                </a>
              </div>
            </div>

            {/* Right Hero Photography + floating craft card */}
            <div className="animate-fade-up [animation-delay:250ms] relative lg:col-span-7">
              <div className="bg-[#F6ECEF] rounded-3xl overflow-hidden border border-[#E8D5DB] shadow-[0_18px_50px_rgba(53,35,42,0.08)] group">
                <div className="w-full aspect-[4/3] lg:h-full overflow-hidden">
                  <ResilientImage
                    src={HERO_IMAGE.src}
                    alt={HERO_IMAGE.alt}
                    fallbackLabel="Atelier Theaelisahouse"
                    fetchPriority="high"
                    width={1200}
                    height={896}
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                </div>
              </div>

              <div className="animate-float hidden sm:flex absolute -bottom-5 left-5 lg:left-6 items-center gap-3 px-4 py-3 bg-[#FDF8F9]/95 backdrop-blur-md border border-[#E8D5DB] rounded-2xl shadow-xl shadow-[#35232A]/10">
                <span className="flex items-center justify-center w-9 h-9 rounded-full bg-[#FBE9EF] text-[#9F3E60]">
                  <Heart className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#35232A]">
                    Crocheté à la main
                  </p>
                  <p className="text-[11px] text-[#705660] tabular-nums">
                    6 à 22 h par pièce · petites séries
                  </p>
                </div>
              </div>

              <div className="animate-float-slow hidden md:flex absolute top-5 right-4 lg:-right-2 items-center gap-3 px-4 py-3 bg-[#FDF8F9]/95 backdrop-blur-md border border-[#E8D5DB] rounded-2xl shadow-xl shadow-[#35232A]/10">
                <span className="flex items-center justify-center w-9 h-9 rounded-full bg-[#FBE9EF] text-[#9F3E60]">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#35232A]">
                    Fils doux &amp; naturels
                  </p>
                  <p className="text-[11px] text-[#705660]">
                    Coton, raphia &amp; mérinos
                  </p>
                </div>
              </div>

              <div className="animate-float hidden lg:flex absolute -bottom-4 right-6 items-center gap-3 px-4 py-3 bg-[#FDF8F9]/95 backdrop-blur-md border border-[#E8D5DB] rounded-2xl shadow-xl shadow-[#35232A]/10 [animation-delay:1.5s]">
                <span className="flex items-center justify-center w-9 h-9 rounded-full bg-[#FBE9EF] text-[#9F3E60]">
                  <Palette className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#35232A]">
                    Sur mesure
                  </p>
                  <p className="text-[11px] text-[#705660]">
                    Couleurs à votre image
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column studio commitment row below hero split */}
          <dl className="animate-fade-up [animation-delay:400ms] relative z-10 mt-12 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              { title: '100 % fait main', desc: 'Chaque pièce crochetée à la main, avec soin.' },
              { title: 'Petites séries', desc: 'Des créations uniques, produites en quantité limitée.' },
              { title: 'Livraison soignée', desc: 'Dakar, Sénégal & international.' },
              { title: 'Commande sur mesure', desc: 'Personnalisez couleurs, taille et modèle sur WhatsApp.' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-[#E8D5DB] bg-[#FFFFFF]/70 backdrop-blur-sm px-4 py-4 sm:px-5">
                <dt className="text-sm font-medium text-[#35232A]">{item.title}</dt>
                <dd className="text-xs text-[#705660] mt-1 leading-relaxed">{item.desc}</dd>
              </div>
            ))}
          </dl>
        </section>

        <CategoryMarquee />

        {/* Section 2: Featured Collection Grid */}
        <section
          id="boutique"
          className="scroll-mt-20 border-t border-[#E8D5DB] bg-[#FDF8F9]"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
            <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-xs text-[#705660] mb-2">
                  Collection Theaelisahouse · Prix de base en FCFA
                </p>
                <h2 className="font-display text-3xl sm:text-[36px] font-normal tracking-tight text-[#35232A] balance-text">
                  Nos créations disponibles
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#705660] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher une pièce, un fil…"
                    aria-label="Rechercher une création"
                    className="w-full sm:w-56 pl-9 pr-3 py-2.5 min-h-[44px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/70 focus:border-[#9F3E60]"
                  />
                </div>

                <label className="sr-only" htmlFor="catalog-sort">
                  Trier les créations
                </label>
                <select
                  id="catalog-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-3.5 py-2.5 min-h-[44px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] focus:border-[#9F3E60] cursor-pointer"
                >
                  <option value="featured">En vedette</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                </select>

                <label className="sr-only" htmlFor="catalog-currency">
                  Choisir la devise
                </label>
                <select
                  id="catalog-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  aria-label="Choisir la devise d’affichage"
                  className="px-3.5 py-2.5 min-h-[44px] bg-[#FBE9EF] border border-[#E2BCC9] rounded-xl text-sm font-medium text-[#35232A] focus:border-[#9F3E60] cursor-pointer"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      Devise : {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </Reveal>

            {/* Interactive Category Filter Bar */}
            <Reveal delay={80} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 mb-8 border-b border-[#E8D5DB]">
              <div
                role="group"
                aria-label="Filtrer par catégorie"
                className="flex flex-wrap items-center gap-1.5"
              >
                {CATEGORIES.map((category) => {
                  const isActive = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSelectedCategory(category)}
                      className={`px-4 py-2 min-h-[40px] text-sm font-medium btn-lisse transition-tactile whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#9F3E60] text-[#FDF8F9]'
                          : 'bg-[#F6ECEF] text-[#705660] hover:text-[#35232A] hover:bg-[#FBE9EF]'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              {currency !== 'XOF' && (
                <p className="text-xs text-[#705660]">
                  Conversion indicative depuis le FCFA.
                </p>
              )}
            </Reveal>

            {filteredProducts.length === 0 ? (
              <div className="py-20 text-center border border-[#E8D5DB] rounded-sm bg-[#F6ECEF]/50">
                <p className="font-display text-2xl text-[#35232A]">
                  Aucune création ne correspond à votre recherche.
                </p>
                <p className="text-sm text-[#705660] mt-2">
                  Essayez un autre mot-clé ou réinitialisez les filtres.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('Tout');
                    setSearchQuery('');
                    setSortBy('featured');
                  }}
                  className="mt-5 px-5 py-2.5 min-h-[40px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile cursor-pointer"
                >
                  Afficher toute la collection
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                {filteredProducts.map((product, index) => {
                  const defaultSwatch =
                    product.swatches.find((s) => s.inStock) ||
                    product.swatches[0];
                  const isFav = favorites.includes(product.id);
                  const isAdded = recentlyAddedId === product.id;

                  return (
                    <Reveal key={product.id} delay={(index % 3) * 80}>
                      <article className="group h-full flex flex-col bg-[#FFFFFF] border border-[#E8D5DB]/80 rounded-[28px] overflow-hidden transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_20px_50px_rgba(53,35,42,0.10)]">
                        <div className="relative aspect-[4/3] w-full bg-[#F6ECEF] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            className="block w-full h-full cursor-pointer text-left"
                            aria-label={`Voir la fiche de ${product.name}`}
                          >
                            <ResilientImage
                              src={product.image}
                              alt={product.imageAlt}
                              fallbackLabel={product.name}
                              loading="lazy"
                              width={1200}
                              height={896}
                              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                              className="w-full h-full object-cover group-hover:scale-[1.04]"
                            />
                          </button>

                          <div className="absolute top-3 left-3">
                            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FDF8F9]/92 backdrop-blur-sm border border-[#E8D5DB] text-[11px] font-medium text-[#35232A] shadow-sm">
                              {product.availabilityLabel}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(product.id)}
                            aria-label={
                              isFav
                                ? `Retirer ${product.name} des favoris`
                                : `Ajouter ${product.name} aux favoris`
                            }
                            aria-pressed={isFav}
                            className={`absolute top-3 right-3 inline-flex items-center justify-center w-10 h-10 btn-lisse transition-tactile cursor-pointer shadow-sm ${
                              isFav
                                ? 'bg-[#9F3E60] text-[#FDF8F9]'
                                : 'bg-[#FDF8F9]/92 backdrop-blur-sm text-[#35232A] hover:bg-[#FFFFFF]'
                            }`}
                          >
                            <Heart
                              className="w-4 h-4"
                              fill={isFav ? 'currentColor' : 'none'}
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <div className="p-5 flex-1 flex flex-col">
                          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#705660]">
                            <span>{product.category}</span>
                          </div>

                          <div className="mt-1.5 flex items-baseline justify-between gap-4">
                            <h3 className="text-[16px] font-semibold text-[#35232A]">
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(product)}
                                className="text-left hover:underline underline-offset-4 decoration-[#9F3E60]/60 cursor-pointer"
                              >
                                {product.name}
                              </button>
                            </h3>
                            <span className="text-[15px] font-semibold text-[#35232A] tabular-nums shrink-0">
                              {formatMoney(product.priceXof, currency)}
                            </span>
                          </div>

                          {currency !== 'XOF' && (
                            <p className="text-right text-[11px] text-[#705660] tabular-nums mt-0.5">
                              {formatMoney(product.priceXof, 'XOF')}
                            </p>
                          )}

                          <p className="mt-1.5 text-sm text-[#705660] leading-relaxed line-clamp-2">
                            {product.shortDescription}
                          </p>

                          <div className="mt-auto pt-4 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-1.5">
                              {product.swatches.map((swatch) => (
                                <span
                                  key={swatch.id}
                                  title={swatch.name}
                                  className="inline-block w-3.5 h-3.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: swatch.hex }}
                                />
                              ))}
                              <span className="ml-1 text-xs text-[#705660] tabular-nums">
                                {product.swatches.length} coloris
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                handleAddToCart(product.id, defaultSwatch.id, 1)
                              }
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium btn-lisse transition-tactile whitespace-nowrap shrink-0 cursor-pointer ${
                                isAdded
                                  ? 'bg-[#9F3E60] text-[#FDF8F9]'
                                  : 'bg-[#FBE9EF] text-[#35232A] hover:bg-[#9F3E60] hover:text-[#FDF8F9]'
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Ajouté</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Ajouter</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    </Reveal>
                  );
                })}

                {/* Symmetrical 6th Commission Card */}
                {showCustomCardInGrid && (
                  <article className="flex flex-col justify-between p-7 sm:p-8 bg-[#9F3E60] text-[#FDF8F9] rounded-[28px] min-h-[380px] shadow-[0_18px_45px_rgba(159,62,96,0.22)]">
                    <div className="flex items-center justify-between gap-4 text-[#FBE9EF]/90">
                      <span className="text-xs">Atelier · Commande unique</span>
                      <StitchMotif variant="shell" className="w-12 h-8" />
                    </div>

                    <div className="py-6 space-y-3">
                      <h3 className="font-display text-2xl sm:text-[28px] leading-tight font-normal tracking-tight balance-text">
                        Une couleur poudrée, une taille ou un cadeau sur mesure ?
                      </h3>
                      <p className="text-sm leading-relaxed text-[#FDF8F9]/90">
                        Confiez-nous votre envie : nous crochetons votre pièce
                        selon votre palette favorite et vos dimensions. Délai :
                        2 à 3 semaines.
                      </p>
                    </div>

                    <a
                      href="#sur-mesure"
                      className="inline-flex items-center justify-between gap-3 px-4 py-3 min-h-[44px] bg-[#FDF8F9] text-[#35232A] text-sm font-medium btn-lisse hover:bg-[#FBE9EF] transition-tactile"
                    >
                      <span>Demander un devis</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </a>
                  </article>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Section 3: Craftsmanship & Yarn Library */}
        <section
          id="savoir-faire"
          className="scroll-mt-20 border-t border-[#E8D5DB] bg-[#F6ECEF]/65"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              {/* Left Narrative Pillars + Testimonial */}
              <Reveal className="lg:col-span-6 space-y-10">
                <div>
                  <p className="text-xs text-[#705660] mb-2">
                    Savoir-faire · Theaelisahouse
                  </p>
                  <h2 className="font-display text-3xl sm:text-[36px] font-normal tracking-tight text-[#35232A] balance-text">
                    Le charme patient d’une maille faite à la main.
                  </h2>
                </div>

                <div className="divide-y divide-[#E8D5DB] border-t border-b border-[#E8D5DB]">
                  {CRAFTSMANSHIP_STEPS.map((step) => (
                    <div key={step.number} className="py-6">
                      <h3 className="text-base font-semibold text-[#35232A] tabular-nums">
                        {step.number} {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#705660] max-w-[54ch]">
                        {step.body}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Adjacent attributable testimonial */}
                <figure className="pt-2 space-y-3">
                  <blockquote className="font-display italic text-xl leading-[1.45] font-normal text-[#35232A]">
                    {CLIENT_TESTIMONIAL.quote}
                  </blockquote>
                  <figcaption className="text-xs text-[#705660]">
                    <span className="font-medium text-[#35232A]">
                      {CLIENT_TESTIMONIAL.author}
                    </span>{' '}
                    · {CLIENT_TESTIMONIAL.context}
                  </figcaption>
                </figure>
              </Reveal>

              {/* Right Yarn & Stitch Specification Cards */}
              <div className="lg:col-span-6 space-y-4">
                <Reveal>
                  <p className="text-xs text-[#705660] mb-3">
                    Matières &amp; schémas de points utilisés
                  </p>
                </Reveal>

                {YARN_LIBRARY.map((yarn, index) => (
                  <Reveal key={yarn.id} delay={index * 70}>
                    <div className="group p-6 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm flex items-start justify-between gap-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#E2BCC9] hover:shadow-lg hover:shadow-[#9F3E60]/5">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 transition-transform duration-300 group-hover:scale-125"
                            style={{ backgroundColor: yarn.swatchHex }}
                            aria-hidden="true"
                          />
                          <h3 className="text-base font-semibold text-[#35232A]">
                            {yarn.name}
                          </h3>
                        </div>
                        <p className="text-xs text-[#705660]">{yarn.origin}</p>
                        <p className="text-sm text-[#705660] leading-relaxed max-w-[42ch]">
                          {yarn.note}
                        </p>
                      </div>

                      <div className="shrink-0 text-[#9F3E60] pt-1 transition-transform duration-300 group-hover:scale-110">
                        <StitchMotif
                          variant={yarn.stitchType}
                          className="w-16 h-10"
                        />
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Custom Order Request */}
        <section
          id="sur-mesure"
          className="scroll-mt-20 border-t border-[#E8D5DB] bg-[#FDF8F9]"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <Reveal className="lg:col-span-5 space-y-4">
                <p className="text-xs text-[#705660]">Commandes spéciales</p>
                <h2 className="font-display text-3xl sm:text-[36px] font-normal tracking-tight text-[#35232A] balance-text">
                  Imaginer une création rien que pour vous.
                </h2>
                <p className="text-[15px] leading-relaxed text-[#705660] max-w-[44ch]">
                  Décrivez le modèle, la teinte et les dimensions souhaitées.
                  Nous vous envoyons une proposition détaillée avec estimation
                  en FCFA (ou dans votre devise) et délai sous 48 heures.
                </p>

                <dl className="pt-4 space-y-2 text-sm border-t border-[#E8D5DB]">
                  <div className="flex justify-between gap-4 py-1">
                    <dt className="text-[#705660]">Délai de confection</dt>
                    <dd className="text-[#35232A] tabular-nums">
                      2 à 3 semaines
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1">
                    <dt className="text-[#705660]">Acompte à la validation</dt>
                    <dd className="text-[#35232A] tabular-nums">30 % du devis</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1">
                    <dt className="text-[#705660]">WhatsApp atelier</dt>
                    <dd className="text-[#35232A] tabular-nums">{WHATSAPP_NUMBER_DISPLAY}</dd>
                  </div>
                </dl>
              </Reveal>

              <Reveal delay={120} className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8D5DB] rounded-[28px] p-6 sm:p-8 shadow-[0_16px_40px_rgba(53,35,42,0.05)]">
                {lastCustomRef ? (
                  <div className="py-6 space-y-5">
                    <div className="flex items-start gap-3 p-4 bg-[#FBE9EF]/70 border border-[#E8C5D1] rounded-2xl">
                      <Check className="w-5 h-5 text-[#9F3E60] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <h3 className="font-display text-2xl text-[#35232A] tabular-nums">
                          Demande {lastCustomRef} prête
                        </h3>
                        <p className="text-sm text-[#705660] mt-1.5 leading-relaxed">
                          Votre demande a été préparée. Pour la validation finale, envoyez-la sur WhatsApp à l’atelier Theaelisahouse ({WHATSAPP_NUMBER_DISPLAY}).
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => openWhatsApp(lastCustomWhatsAppMessage)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Envoyer sur WhatsApp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openOrdersDrawer('custom')}
                        className="px-5 py-2.5 min-h-[44px] border border-[#E8D5DB] text-[#35232A] text-sm font-medium btn-lisse hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
                      >
                        Voir mes demandes
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLastCustomRef(null);
                          setLastCustomWhatsAppMessage('');
                        }}
                        className="px-5 py-2.5 min-h-[44px] text-[#705660] text-sm font-medium hover:text-[#35232A] transition-tactile cursor-pointer"
                      >
                        Nouvelle demande
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleCustomSubmit} className="space-y-5">
                    <div className="flex items-start justify-between gap-4 pb-1">
                      <div>
                        <p className="text-sm font-medium text-[#35232A]">Décrivez votre idée, on s’occupe du reste.</p>
                        <p className="text-xs text-[#705660] mt-1">Quelques infos suffisent pour recevoir un devis sur WhatsApp.</p>
                      </div>
                      <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-[#FBE9EF] text-[#9F3E60] text-[11px] font-medium whitespace-nowrap">Réponse sous 48 h</span>
                    </div>

                    <div>
                      <p className="block text-sm font-medium text-[#35232A] mb-2">Je veux créer…</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {CUSTOM_CREATION_TYPES.map((type) => {
                          const active = customForm.creationType === type.value;
                          return (
                            <button
                              key={type.value}
                              type="button"
                              onClick={() => setCustomForm((f) => ({ ...f, creationType: type.value }))}
                              className={`px-3 py-3 rounded-2xl border text-left transition-tactile cursor-pointer ${active ? 'border-[#9F3E60] bg-[#FBE9EF]' : 'border-[#E8D5DB] bg-[#FDF8F9] hover:bg-[#FFFFFF]'}`}
                            >
                              <span className={`block text-sm font-medium ${active ? 'text-[#9F3E60]' : 'text-[#35232A]'}`}>{type.label}</span>
                              <span className="block text-[11px] text-[#705660] mt-0.5 leading-snug">{type.note}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="custom-color" className="block text-sm font-medium text-[#35232A] mb-2">Couleurs souhaitées</label>
                      <div className="flex flex-wrap gap-2 mb-2">
                        {COLOR_SUGGESTIONS.map((color) => {
                          const active = customForm.preferredColor.toLowerCase().includes(color.name.toLowerCase());
                          return (
                            <button
                              key={color.name}
                              type="button"
                              onClick={() => setCustomForm((f) => {
                                const parts = f.preferredColor.split(',').map((p) => p.trim()).filter(Boolean);
                                const exists = parts.some((p) => p.toLowerCase() === color.name.toLowerCase());
                                const next = exists ? parts.filter((p) => p.toLowerCase() !== color.name.toLowerCase()) : [...parts, color.name];
                                return { ...f, preferredColor: next.join(', ') };
                              })}
                              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs transition-tactile cursor-pointer ${active ? 'border-[#9F3E60] bg-[#FBE9EF] text-[#35232A]' : 'border-[#E8D5DB] bg-[#FFFFFF] text-[#705660] hover:border-[#D7B9C4]'}`}
                              aria-pressed={active}
                            >
                              <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: color.hex }} aria-hidden="true" />
                              <span>{color.name}</span>
                            </button>
                          );
                        })}
                      </div>
                      <input
                        id="custom-color"
                        type="text"
                        value={customForm.preferredColor}
                        onChange={(e) => setCustomForm((f) => ({ ...f, preferredColor: e.target.value }))}
                        placeholder="Ou écrivez vos couleurs…"
                        className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                      />
                    </div>

                    <div>
                      <label htmlFor="custom-details" className="block text-sm font-medium text-[#35232A] mb-1.5">Décrivez votre projet *</label>
                      <textarea
                        id="custom-details"
                        required
                        rows={3}
                        value={customForm.details}
                        onChange={(e) => setCustomForm((f) => ({ ...f, details: e.target.value }))}
                        placeholder="Ex. : un cabas pour l’été, doublé, avec anses solides…"
                        className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60] resize-none"
                      />
                    </div>

                    <div className="rounded-2xl border border-[#E8D5DB] bg-[#FDF8F9]/70">
                      <button
                        type="button"
                        onClick={() => setCustomMoreOpen((v) => !v)}
                        className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left cursor-pointer"
                        aria-expanded={customMoreOpen}
                      >
                        <div>
                          <p className="text-sm font-medium text-[#35232A]">Ajouter des précisions <span className="text-[#705660] font-normal">(optionnel)</span></p>
                          <p className="text-[11px] text-[#705660] mt-0.5">Photo du modèle, taille, occasion, budget.</p>
                        </div>
                        <span className="text-[#9F3E60] text-sm font-medium">{customMoreOpen ? 'Masquer' : 'Ajouter'}</span>
                      </button>

                      {customMoreOpen && (
                        <div className="px-4 pb-4 space-y-4 border-t border-[#E8D5DB] pt-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label htmlFor="custom-budget" className="block text-sm font-medium text-[#35232A] mb-1.5">Budget estimé</label>
                              <select
                                id="custom-budget"
                                value={customForm.budgetIndex}
                                onChange={(e) => setCustomForm((f) => ({ ...f, budgetIndex: Number(e.target.value) }))}
                                className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] focus:border-[#9F3E60] cursor-pointer tabular-nums"
                              >
                                {budgetOptions.map((label, idx) => (
                                  <option key={`${idx}-${label}`} value={idx}>{label}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label htmlFor="custom-occasion" className="block text-sm font-medium text-[#35232A] mb-1.5">Occasion / délai</label>
                              <input
                                id="custom-occasion"
                                type="text"
                                value={customForm.occasion}
                                onChange={(e) => setCustomForm((f) => ({ ...f, occasion: e.target.value }))}
                                placeholder="Anniversaire, cadeau, date…"
                                className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label htmlFor="custom-size" className="block text-sm font-medium text-[#35232A] mb-1.5">Taille / dimensions</label>
                              <input
                                id="custom-size"
                                type="text"
                                value={customForm.sizeDetails}
                                onChange={(e) => setCustomForm((f) => ({ ...f, sizeDetails: e.target.value }))}
                                placeholder="Taille M, 30 x 20 cm…"
                                className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-[#35232A] mb-1.5">Photo du modèle</label>
                              <div className="flex items-center gap-3">
                                <label className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer">
                                  <ImagePlus className="w-4 h-4 text-[#9F3E60]" aria-hidden="true" />
                                  <span>{customImageLoading ? 'Chargement…' : (customForm.image ? 'Changer' : 'Ajouter')}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!file) return;
                                      setCustomImageLoading(true);
                                      try {
                                        const dataUrl = await compressImageFileForFirestore(file);
                                        setCustomForm((f) => ({ ...f, image: dataUrl }));
                                        setCustomError('');
                                      } catch (err) {
                                        setCustomError(err instanceof Error ? err.message : 'Impossible de charger la photo.');
                                      } finally {
                                        setCustomImageLoading(false);
                                      }
                                    }}
                                  />
                                </label>
                                {customForm.image && (
                                  <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-[#E8D5DB] bg-[#F6ECEF] shrink-0">
                                    <img src={customForm.image} alt="Aperçu du modèle" className="w-full h-full object-cover" />
                                    <button type="button" onClick={() => setCustomForm((f) => ({ ...f, image: '' }))} aria-label="Retirer la photo" className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#35232A] text-white text-[10px] flex items-center justify-center cursor-pointer">×</button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="custom-name" className="block text-sm font-medium text-[#35232A] mb-1.5">Votre nom *</label>
                        <input id="custom-name" type="text" required value={customForm.fullName} onChange={(e) => setCustomForm((f) => ({ ...f, fullName: e.target.value }))} placeholder="Prénom et nom" className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]" />
                      </div>
                      <div>
                        <label htmlFor="custom-email" className="block text-sm font-medium text-[#35232A] mb-1.5">Votre e-mail *</label>
                        <input id="custom-email" type="email" required value={customForm.email} onChange={(e) => setCustomForm((f) => ({ ...f, email: e.target.value }))} placeholder="vous@exemple.com" className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]" />
                      </div>
                    </div>

                    {customError && (
                      <p role="alert" className="text-sm text-[#7A271A] bg-[#FDF3F1] border border-[#F0CFC9] rounded-xl px-3.5 py-2.5">{customError}</p>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                      <p className="text-xs text-[#705660] leading-relaxed">
                        Validation finale sur WhatsApp avec l’atelier. <span className="tabular-nums">{WHATSAPP_NUMBER_DISPLAY}</span>
                      </p>
                      <button type="submit" className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile whitespace-nowrap cursor-pointer">
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Continuer sur WhatsApp</span>
                      </button>
                    </div>
                  </form>
                )}
              </Reveal>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E8D5DB] bg-[#F6ECEF]/55">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-1.5">
            <a
              href="#accueil"
              className="font-display text-lg font-medium tracking-[0.06em] text-[#35232A]"
            >
              Theaelisahouse
            </a>
            <p className="text-xs text-[#705660]">
              Atelier de crochet artisanal · Livraison locale &amp; internationale · © 2026 Theaelisahouse
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[#705660]">
            <a href="#boutique" className="hover:text-[#35232A] transition-tactile">
              Boutique
            </a>
            <a
              href="#savoir-faire"
              className="hover:text-[#35232A] transition-tactile"
            >
              Savoir-faire
            </a>
            <a
              href="#sur-mesure"
              className="hover:text-[#35232A] transition-tactile"
            >
              Sur mesure
            </a>
            <button
              type="button"
              onClick={() => openOrdersDrawer('orders')}
              className="hover:text-[#35232A] transition-tactile cursor-pointer"
            >
              Commandes
            </button>
            <button
              type="button"
              onClick={() => openOrdersDrawer('favorites')}
              className="hover:text-[#35232A] transition-tactile cursor-pointer tabular-nums"
            >
              Favoris ({favorites.length})
            </button>
            <a
              href="https://wa.me/221709317532"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 hover:text-[#35232A] transition-tactile"
            >
              <MessageCircle className="w-4 h-4 text-[#9F3E60]" aria-hidden="true" />
              <span className="tabular-nums">WhatsApp {WHATSAPP_NUMBER_DISPLAY}</span>
            </a>
            <label className="sr-only" htmlFor="footer-currency">
              Devise
            </label>
            <select
              id="footer-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="px-2.5 py-1.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-xs font-medium text-[#35232A] focus:border-[#9F3E60] cursor-pointer"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      <ProductModal
        product={selectedProduct}
        currency={currency}
        isFavorite={
          selectedProduct ? favorites.includes(selectedProduct.id) : false
        }
        onClose={closeProductModal}
        onToggleFavorite={handleToggleFavorite}
        onAddToCart={handleAddToCart}
      />

      {/* Cart & Checkout Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        currency={currency}
        items={cart}
        products={products}
        onCurrencyChange={setCurrency}
        onClose={closeCartDrawer}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
        onViewOrders={() => openOrdersDrawer('orders')}
      />

      {/* Orders, Favorites & Custom Requests Drawer */}
      <OrdersDrawer
        isOpen={isOrdersOpen}
        currency={currency}
        initialTab={ordersInitialTab}
        orders={orders}
        favoriteIds={favorites}
        customRequests={customRequests}
        products={products}
        onClose={closeOrdersDrawer}
        onToggleFavorite={handleToggleFavorite}
        onSelectProduct={(product) => setSelectedProduct(product)}
        onQuickAdd={(productId, swatchId) =>
          handleAddToCart(productId, swatchId, 1)
        }
      />

      {/* Private Owner Access Gate (no public links) */}
      <AtelierAccessModal
        isOpen={isAtelierAccessOpen}
        currentUser={currentUser}
        onClose={closeAtelierAccess}
        onUnlocked={unlockAtelier}
      />

      {/* Private Full-Screen Shop Administration */}
      {isAtelierOpen && ownerAuthorized && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FDF8F9] text-sm text-[#705660]">
              Chargement de l’Espace Administration…
            </div>
          }
        >
          <AdminDashboard
            products={products}
            isCatalogSeeded={isCatalogSeeded}
            adminOrders={adminOrders}
            adminCustomRequests={adminCustomRequests}
            currency={currency}
            ownerEmail={currentUser?.email ?? null}
            onClose={closeAdmin}
            onLock={() => {
              void signOutOwner();
              setAdminAuthorized(false);
              setIsAtelierOpen(false);
              clearAtelierUrlHint();
              setToast({
                message: 'Déconnecté de l’Espace Administration.',
              });
            }}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onSeedDefaults={handleSeedDefaults}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onUpdateCustomStatus={handleUpdateCustomStatus}
            onUpdateCustomQuote={handleUpdateCustomQuote}
            budgetOptions={budgetOptions}
            onSaveBudgetOptions={handleSaveBudgetOptions}
          />
        </Suspense>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-5 right-5 z-50 flex items-center gap-4 px-4 py-3 bg-[#35232A] text-[#FDF8F9] rounded-sm shadow-lg text-sm max-w-[340px]"
        >
          <span className="truncate">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={toast.onAction}
              className="text-xs font-medium underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer hover:text-[#FBE9EF]"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
