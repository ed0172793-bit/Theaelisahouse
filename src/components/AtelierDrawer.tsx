import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  LogOut,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CurrencyCode,
  CustomRequest,
  OrderRecord,
  Product,
  ProductCategory,
  YarnSwatch,
} from '../types/store';
import { formatMoney, formatShortDate } from '../data/products';
import { ResilientImage } from './ResilientImage';

interface AtelierDrawerProps {
  isOpen: boolean;
  products: Product[];
  isCatalogSeeded: boolean;
  adminOrders: OrderRecord[];
  adminCustomRequests: CustomRequest[];
  currency: CurrencyCode;
  ownerEmail: string | null;
  onClose: () => void;
  onLock: () => void;
  onSaveProduct: (product: Product, isNew: boolean) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: string) => Promise<void>;
  onUpdateCustomStatus: (requestId: string, status: string) => Promise<void>;
}

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Sacs & Cabas',
  'Vêtements',
  'Décoration',
  'Accessoires',
];

const AVAILABILITY_OPTIONS = [
  'En stock',
  'Petite série',
  'Sur commande',
  'Nouveauté',
  'Épuisé',
];

const ORDER_STATUS_OPTIONS = [
  'Confirmée · En préparation',
  'En cours de livraison',
  'Livrée',
  'Annulée',
];

const CUSTOM_STATUS_OPTIONS = [
  'Reçue · Réponse sous 48 h',
  'Devis envoyé',
  'Validée',
  'Clôturée',
];

function createEmptyDraft(): Product {
  return {
    id: `creation-${Date.now()}`,
    name: '',
    category: 'Sacs & Cabas',
    priceXof: 35000,
    availabilityLabel: 'Nouveauté',
    craftHours: 8,
    shortDescription: '',
    description: '',
    composition: '100 % coton biologique peigné',
    dimensions: '',
    care: 'Lavage doux à la main à 30 °C. Séchage à plat.',
    stitchName: 'Maille serrée',
    image: '',
    imageAlt: '',
    featuredRank: 0,
    swatches: [
      { id: 'creme', name: 'Crème vanille', hex: '#EDE6DB', inStock: true },
      { id: 'rose', name: 'Rose poudré', hex: '#DFBAC4', inStock: true },
    ],
  };
}

async function compressImageFileForFirestore(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format d’image non pris en charge.'));
      img.onload = () => {
        const maxWidth = 680;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Compression indisponible.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 380000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.55);
        }
        if (dataUrl.length > 390000) {
          reject(new Error('Cette image reste trop lourde. Essayez une photo plus petite.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function AtelierDrawer({
  isOpen,
  products,
  isCatalogSeeded,
  adminOrders,
  adminCustomRequests,
  currency,
  ownerEmail,
  onClose,
  onLock,
  onSaveProduct,
  onDeleteProduct,
  onSeedDefaults,
  onUpdateOrderStatus,
  onUpdateCustomStatus,
}: AtelierDrawerProps) {
  const [tab, setTab] = useState<'catalog' | 'orders' | 'custom'>('catalog');
  const [view, setView] = useState<'list' | 'form'>('list');
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState<Product>(() => createEmptyDraft());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [imageNotice, setImageNotice] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const openNewForm = () => {
    setDraft({
      ...createEmptyDraft(),
      featuredRank: 0,
    });
    setIsCreating(true);
    setFormError('');
    setImageNotice('');
    setView('form');
  };

  const openEditForm = (product: Product) => {
    setDraft({
      ...product,
      swatches: product.swatches.map((s) => ({ ...s })),
    });
    setIsCreating(false);
    setFormError('');
    setImageNotice('');
    setView('form');
  };

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Veuillez choisir un fichier image (JPG, PNG ou WebP).');
      return;
    }
    try {
      setFormError('');
      setImageNotice('Compression pour synchronisation rapide…');
      const dataUrl = await compressImageFileForFirestore(file);
      setDraft((prev) => ({
        ...prev,
        image: dataUrl,
        imageAlt: prev.imageAlt || prev.name || 'Création Theaelisahouse',
      }));
      setImageNotice('Photo optimisée et prête à publier.');
    } catch (err) {
      setImageNotice('');
      setFormError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger cette photo.'
      );
    } finally {
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleSwatchChange = (index: number, patch: Partial<YarnSwatch>) => {
    setDraft((prev) => ({
      ...prev,
      swatches: prev.swatches.map((s, idx) =>
        idx === index ? { ...s, ...patch } : s
      ),
    }));
  };

  const handleAddSwatch = () => {
    if (draft.swatches.length >= 10) return;
    setDraft((prev) => ({
      ...prev,
      swatches: [
        ...prev.swatches,
        {
          id: `swatch-${Date.now()}`,
          name: 'Nouveau coloris',
          hex: '#9F3E60',
          inStock: true,
        },
      ],
    }));
  };

  const handleRemoveSwatch = (index: number) => {
    setDraft((prev) => {
      if (prev.swatches.length <= 1) return prev;
      return {
        ...prev,
        swatches: prev.swatches.filter((_, idx) => idx !== index),
      };
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanName = draft.name.trim();
    const cleanShort = draft.shortDescription.trim();
    const cleanFull = draft.description.trim();

    if (!cleanName) {
      setFormError('Veuillez indiquer le nom de la création.');
      return;
    }
    if (!Number.isFinite(draft.priceXof) || draft.priceXof <= 0) {
      setFormError('Veuillez saisir un prix valide en FCFA.');
      return;
    }
    if (!cleanShort && !cleanFull) {
      setFormError('Veuillez ajouter une description pour cet article.');
      return;
    }
    if (draft.image.length > 395000) {
      setFormError('L’image dépasse la taille maximale autorisée.');
      return;
    }

    const cleanedSwatches = draft.swatches.map((s, idx) => ({
      ...s,
      id: s.id || `swatch-${idx}-${Date.now()}`,
      name: s.name.trim() || `Coloris ${idx + 1}`,
    }));

    const finalProduct: Product = {
      ...draft,
      name: cleanName,
      priceXof: Math.round(draft.priceXof),
      craftHours: Math.max(1, Math.round(draft.craftHours || 1)),
      shortDescription: cleanShort || cleanFull,
      description: cleanFull || cleanShort,
      imageAlt: draft.imageAlt.trim() || cleanName,
      swatches:
        cleanedSwatches.length > 0
          ? cleanedSwatches
          : [
              {
                id: 'defaut',
                name: 'Coloris unique',
                hex: '#EDE6DB',
                inStock: true,
              },
            ],
    };

    setSaving(true);
    setFormError('');
    try {
      await onSaveProduct(finalProduct, isCreating);
      setView('list');
      setImageNotice('');
    } catch {
      setFormError(
        'La sauvegarde en ligne a échoué. Vérifiez votre connexion et réessayez.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(products, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'theaelisahouse-catalogue.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSeedClick = async () => {
    setSaving(true);
    setFormError('');
    try {
      await onSeedDefaults();
    } catch {
      setFormError('Impossible d’importer les modèles initiaux.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#35232A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Espace Atelier — Gestion en temps réel"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-[620px] h-full bg-[#FDF8F9] border-l border-[#E8D5DB] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E8D5DB] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {tab === 'catalog' && view === 'form' && (
              <button
                type="button"
                onClick={() => {
                  setView('list');
                  setFormError('');
                }}
                aria-label="Retour au catalogue"
                className="inline-flex items-center justify-center w-9 h-9 rounded-sm hover:bg-[#F6ECEF] text-[#35232A] transition-tactile cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-normal text-[#35232A] truncate">
                {tab === 'catalog' && view === 'form'
                  ? isCreating
                    ? 'Publier une création'
                    : 'Modifier la création'
                  : 'Espace Atelier'}
              </h2>
              <p className="text-xs text-[#705660] mt-0.5 truncate">
                Synchronisé en temps réel{ownerEmail ? ` · ${ownerEmail}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onLock}
              title="Se déconnecter et verrouiller"
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#705660] hover:text-[#35232A] hover:bg-[#F6ECEF] text-xs font-medium rounded-sm transition-tactile cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’Espace Atelier"
              className="inline-flex items-center justify-center w-10 h-10 rounded-sm hover:bg-[#F6ECEF] text-[#35232A] transition-tactile cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        {view === 'list' && (
          <div className="px-6 py-3 border-b border-[#E8D5DB]">
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6ECEF] rounded-sm">
              <button
                type="button"
                onClick={() => setTab('catalog')}
                className={`py-2 px-2 text-xs font-medium rounded-sm transition-tactile whitespace-nowrap cursor-pointer tabular-nums ${
                  tab === 'catalog'
                    ? 'bg-[#FFFFFF] text-[#35232A] shadow-xs'
                    : 'text-[#705660] hover:text-[#35232A]'
                }`}
              >
                Catalogue ({isCatalogSeeded ? products.length : 0})
              </button>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`py-2 px-2 text-xs font-medium rounded-sm transition-tactile whitespace-nowrap cursor-pointer tabular-nums ${
                  tab === 'orders'
                    ? 'bg-[#FFFFFF] text-[#35232A] shadow-xs'
                    : 'text-[#705660] hover:text-[#35232A]'
                }`}
              >
                Commandes ({adminOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('custom')}
                className={`py-2 px-2 text-xs font-medium rounded-sm transition-tactile whitespace-nowrap cursor-pointer tabular-nums ${
                  tab === 'custom'
                    ? 'bg-[#FFFFFF] text-[#35232A] shadow-xs'
                    : 'text-[#705660] hover:text-[#35232A]'
                }`}
              >
                Devis ({adminCustomRequests.length})
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {tab === 'catalog' && view === 'list' && (
            <div className="space-y-6">
              {!isCatalogSeeded && (
                <div className="p-4 bg-[#FBE9EF]/80 border border-[#E2BCC9] rounded-sm space-y-3">
                  <p className="text-sm text-[#35232A] leading-relaxed">
                    Votre catalogue en ligne est encore vide. Importez les 5
                    modèles de départ dans la base temps réel ou publiez votre
                    première création.
                  </p>
                  <button
                    type="button"
                    onClick={handleSeedClick}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] bg-[#9F3E60] text-[#FDF8F9] text-xs font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {saving
                        ? 'Import en cours…'
                        : 'Importer les 5 modèles de départ'}
                    </span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#705660] tabular-nums">
                  {isCatalogSeeded
                    ? `${products.length} création${products.length > 1 ? 's' : ''} en ligne`
                    : 'En attente de votre première publication'}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Exporter</span>
                  </button>
                  <button
                    type="button"
                    onClick={openNewForm}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Nouvelle création</span>
                  </button>
                </div>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-sm text-[#7A271A] bg-[#FDF3F1] border border-[#F0CFC9] rounded-sm px-3.5 py-2.5"
                >
                  {formError}
                </p>
              )}

              {isCatalogSeeded && (
                <ul className="divide-y divide-[#E8D5DB] border-t border-b border-[#E8D5DB]">
                  {products.map((product) => (
                    <li
                      key={product.id}
                      className="py-4 flex items-center gap-4"
                    >
                      <div className="w-16 h-16 bg-[#F6ECEF] rounded-sm overflow-hidden shrink-0">
                        <ResilientImage
                          src={product.image}
                          alt={product.imageAlt}
                          fallbackLabel={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-[#35232A] truncate">
                          {product.name}
                        </h3>
                        <p className="text-xs text-[#705660] mt-0.5 truncate">
                          {product.category} · {product.availabilityLabel}
                        </p>
                        <p className="text-sm font-medium text-[#35232A] mt-1 tabular-nums">
                          {formatMoney(product.priceXof, 'XOF')}
                          {currency !== 'XOF' && (
                            <span className="ml-2 text-xs font-normal text-[#705660]">
                              ({formatMoney(product.priceXof, currency)})
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(product)}
                          aria-label={`Modifier ${product.name}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#FBE9EF] transition-tactile cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">Modifier</span>
                        </button>

                        {confirmDeleteId === product.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteProduct(product.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-2 min-h-[38px] bg-[#7A271A] text-[#FDF8F9] text-xs font-medium rounded-sm cursor-pointer"
                          >
                            Confirmer
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            aria-label={`Supprimer ${product.name}`}
                            className="inline-flex items-center justify-center w-9 h-9 border border-[#E8D5DB] bg-[#FFFFFF] text-[#705660] hover:text-[#7A271A] hover:border-[#E8C5C1] rounded-sm transition-tactile cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'catalog' && view === 'form' && (
            <form
              id="atelier-product-form"
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              {/* Photo preview & upload */}
              <div className="space-y-2.5">
                <label className="block text-sm font-medium text-[#35232A]">
                  Photo de la création
                </label>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="w-28 h-24 bg-[#F6ECEF] border border-[#E8D5DB] rounded-sm overflow-hidden shrink-0">
                    <ResilientImage
                      src={draft.image}
                      alt={draft.name || 'Aperçu'}
                      fallbackLabel="Sans photo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-[#FBE9EF] border border-[#E2BCC9] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#9F3E60] hover:text-[#FDF8F9] transition-tactile cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Importer depuis mon appareil</span>
                      </button>
                      {draft.image && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, image: '' }))
                          }
                          className="px-2.5 py-2 text-xs text-[#705660] hover:text-[#35232A] cursor-pointer"
                        >
                          Retirer
                        </button>
                      )}
                    </div>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoUpload}
                    />
                    <input
                      type="url"
                      value={draft.image.startsWith('data:') ? '' : draft.image}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, image: e.target.value }))
                      }
                      placeholder="Ou coller un lien d’image (https://…)"
                      className="w-full px-3 py-2 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-xs text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                    />
                    {imageNotice && (
                      <p className="text-xs text-[#705660]">{imageNotice}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Name & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="atelier-name"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Nom de l’article *
                  </label>
                  <input
                    id="atelier-name"
                    type="text"
                    required
                    maxLength={120}
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Ex. : Sac Pétale d’Été"
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="atelier-category"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Catégorie
                  </label>
                  <select
                    id="atelier-category"
                    value={draft.category}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        category: e.target.value as ProductCategory,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60] cursor-pointer"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Price FCFA, Availability, Craft Hours */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="atelier-price"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Prix (FCFA) *
                  </label>
                  <input
                    id="atelier-price"
                    type="number"
                    min={500}
                    step={500}
                    required
                    value={draft.priceXof}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        priceXof: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60] tabular-nums"
                  />
                  {draft.priceXof > 0 && (
                    <p className="text-[11px] text-[#705660] mt-1 tabular-nums">
                      ≈ {formatMoney(draft.priceXof, 'EUR')} ·{' '}
                      {formatMoney(draft.priceXof, 'USD')}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="atelier-availability"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Disponibilité
                  </label>
                  <select
                    id="atelier-availability"
                    value={draft.availabilityLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        availabilityLabel: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60] cursor-pointer"
                  >
                    {AVAILABILITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="atelier-hours"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Heures de travail
                  </label>
                  <input
                    id="atelier-hours"
                    type="number"
                    min={1}
                    max={500}
                    value={draft.craftHours}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        craftHours: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60] tabular-nums"
                  />
                </div>
              </div>

              {/* Short & Full Descriptions */}
              <div>
                <label
                  htmlFor="atelier-short-desc"
                  className="block text-sm font-medium text-[#35232A] mb-1.5"
                >
                  Description courte (carte boutique) *
                </label>
                <input
                  id="atelier-short-desc"
                  type="text"
                  required
                  maxLength={240}
                  value={draft.shortDescription}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      shortDescription: e.target.value,
                    }))
                  }
                  placeholder="Ex. : Petit sac rond en coton rose poudré, doublé main."
                  className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60]"
                />
              </div>

              <div>
                <label
                  htmlFor="atelier-full-desc"
                  className="block text-sm font-medium text-[#35232A] mb-1.5"
                >
                  Description détaillée (fiche article) *
                </label>
                <textarea
                  id="atelier-full-desc"
                  rows={3}
                  required
                  maxLength={2000}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Décrivez le rendu, les occasions de le porter, les finitions…"
                  className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60] resize-none"
                />
              </div>

              {/* Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="atelier-composition"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Composition
                  </label>
                  <input
                    id="atelier-composition"
                    type="text"
                    maxLength={200}
                    value={draft.composition}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        composition: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="atelier-dimensions"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Dimensions / Taille
                  </label>
                  <input
                    id="atelier-dimensions"
                    type="text"
                    maxLength={200}
                    value={draft.dimensions}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        dimensions: e.target.value,
                      }))
                    }
                    placeholder="Ex. : 25 cm × 20 cm · Bandoulière 110 cm"
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="atelier-stitch"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Point utilisé
                  </label>
                  <input
                    id="atelier-stitch"
                    type="text"
                    maxLength={120}
                    value={draft.stitchName}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        stitchName: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="atelier-care"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Entretien
                  </label>
                  <input
                    id="atelier-care"
                    type="text"
                    maxLength={300}
                    value={draft.care}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        care: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] focus:border-[#9F3E60]"
                  />
                </div>
              </div>

              {/* Swatches editor */}
              <div className="pt-2 border-t border-[#E8D5DB] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#35232A]">
                    Coloris disponibles (max 10)
                  </span>
                  {draft.swatches.length < 10 && (
                    <button
                      type="button"
                      onClick={handleAddSwatch}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#9F3E60] hover:underline underline-offset-4 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ajouter un coloris</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {draft.swatches.map((swatch, idx) => (
                    <div
                      key={swatch.id}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm"
                    >
                      <input
                        type="color"
                        value={swatch.hex}
                        aria-label={`Couleur du coloris ${idx + 1}`}
                        onChange={(e) =>
                          handleSwatchChange(idx, { hex: e.target.value })
                        }
                        className="w-8 h-8 rounded-sm border border-[#E8D5DB] cursor-pointer shrink-0 bg-transparent"
                      />
                      <input
                        type="text"
                        maxLength={60}
                        value={swatch.name}
                        aria-label={`Nom du coloris ${idx + 1}`}
                        onChange={(e) =>
                          handleSwatchChange(idx, { name: e.target.value })
                        }
                        className="flex-1 min-w-[120px] px-2.5 py-1.5 border border-[#E8D5DB] rounded-sm text-xs text-[#35232A] focus:border-[#9F3E60]"
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#705660] whitespace-nowrap cursor-pointer">
                        <input
                          type="checkbox"
                          checked={swatch.inStock}
                          onChange={(e) =>
                            handleSwatchChange(idx, {
                              inStock: e.target.checked,
                            })
                          }
                          className="accent-[#9F3E60]"
                        />
                        <span>En stock</span>
                      </label>
                      {draft.swatches.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSwatch(idx)}
                          aria-label="Supprimer ce coloris"
                          className="p-1.5 text-[#705660] hover:text-[#7A271A] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-sm text-[#7A271A] bg-[#FDF3F1] border border-[#F0CFC9] rounded-sm px-3.5 py-2.5"
                >
                  {formError}
                </p>
              )}
            </form>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              {adminOrders.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-xl text-[#35232A]">
                    Aucune commande reçue
                  </p>
                  <p className="text-sm text-[#705660]">
                    Toutes les commandes passées par vos clientes sur téléphone ou
                    ordinateur apparaîtront ici en direct.
                  </p>
                </div>
              ) : (
                adminOrders.map((order) => (
                  <article
                    key={order.id}
                    className="p-4 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#35232A] tabular-nums">
                          {order.id} · {order.shipping.fullName}
                        </p>
                        <p className="text-xs text-[#705660] mt-0.5">
                          {formatShortDate(order.createdAt)} ·{' '}
                          {order.shipping.phone} · {order.shipping.email}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-[#35232A] tabular-nums shrink-0">
                        {formatMoney(order.totalXof, 'XOF')}
                      </span>
                    </div>

                    <ul className="border-t border-[#E8D5DB] pt-2.5 space-y-1 text-xs text-[#705660]">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${order.id}-${idx}`}
                          className="flex justify-between gap-2"
                        >
                          <span className="truncate">
                            {item.quantity} × {item.name} ({item.swatchName})
                          </span>
                          <span className="tabular-nums text-[#35232A] shrink-0">
                            {formatMoney(item.unitPriceXof * item.quantity, 'XOF')}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="border-t border-[#E8D5DB] pt-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-[#705660]">
                        {order.shipping.address}, {order.shipping.city}
                        {order.shipping.notes ? ` · Note : ${order.shipping.notes}` : ''}
                      </span>

                      <select
                        aria-label={`Statut de la commande ${order.id}`}
                        value={order.status}
                        onChange={(e) =>
                          onUpdateOrderStatus(order.id, e.target.value)
                        }
                        className="px-2.5 py-1.5 bg-[#FBE9EF] border border-[#E2BCC9] rounded-sm text-xs font-medium text-[#35232A] cursor-pointer"
                      >
                        {ORDER_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-4">
              {adminCustomRequests.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-xl text-[#35232A]">
                    Aucune demande sur mesure
                  </p>
                  <p className="text-sm text-[#705660]">
                    Les demandes envoyées depuis le formulaire Sur mesure
                    s’afficheront ici en temps réel.
                  </p>
                </div>
              ) : (
                adminCustomRequests.map((req) => (
                  <article
                    key={req.id}
                    className="p-4 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#35232A] tabular-nums">
                          {req.id} · {req.fullName}
                        </p>
                        <p className="text-xs text-[#705660] mt-0.5">
                          {formatShortDate(req.createdAt)} · {req.email}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#35232A] tabular-nums shrink-0">
                        {req.budgetRange}
                      </span>
                    </div>

                    <p className="text-sm text-[#35232A] leading-relaxed">
                      {req.details}
                    </p>

                    <div className="border-t border-[#E8D5DB] pt-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-[#705660]">
                        {req.creationType} · Teinte : {req.preferredColor}
                      </span>

                      <select
                        aria-label={`Statut du devis ${req.id}`}
                        value={req.status}
                        onChange={(e) =>
                          onUpdateCustomStatus(req.id, e.target.value)
                        }
                        className="px-2.5 py-1.5 bg-[#FBE9EF] border border-[#E2BCC9] rounded-sm text-xs font-medium text-[#35232A] cursor-pointer"
                      >
                        {CUSTOM_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer action bar when editing/creating */}
        {tab === 'catalog' && view === 'form' && (
          <div className="px-6 py-4 border-t border-[#E8D5DB] bg-[#FDF8F9] flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setView('list');
                setFormError('');
              }}
              className="px-4 py-2.5 min-h-[42px] border border-[#E8D5DB] text-[#35232A] text-sm font-medium rounded-sm hover:bg-[#F6ECEF] transition-tactile cursor-pointer disabled:opacity-60"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="atelier-product-form"
              disabled={saving}
              className="px-5 py-2.5 min-h-[42px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer disabled:opacity-60"
            >
              {saving
                ? 'Publication en cours…'
                : isCreating
                  ? 'Publier en temps réel'
                  : 'Enregistrer les modifications'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
