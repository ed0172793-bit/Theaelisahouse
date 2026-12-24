import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { CurrencyCode, Product, ProductCategory, YarnSwatch } from '../../types/store';
import { formatMoney } from '../../data/products';
import { ResilientImage } from '../ResilientImage';
import {
  AdminFeedback,
  AVAILABILITY_OPTIONS,
  compressImageFileForFirestore,
  createEmptyDraft,
  downloadFile,
  PRODUCT_CATEGORIES,
} from './adminUtils';

interface AdminCatalogProps {
  products: Product[];
  isCatalogSeeded: boolean;
  currency: CurrencyCode;
  onNotify: (feedback: AdminFeedback) => void;
  onSaveProduct: (product: Product, isNew: boolean) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
  startInForm?: boolean;
  onFormOpened?: () => void;
}

export function AdminCatalog({
  products,
  isCatalogSeeded,
  currency,
  onNotify,
  onSaveProduct,
  onDeleteProduct,
  onSeedDefaults,
  startInForm = false,
  onFormOpened,
}: AdminCatalogProps) {
  const [view, setView] = useState<'list' | 'form'>('list');
  const [isCreating, setIsCreating] = useState(true);
  const [draft, setDraft] = useState<Product>(() => createEmptyDraft());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [imageNotice, setImageNotice] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (startInForm) {
      openNewForm();
      onFormOpened?.();
    }
    // Only react when the quick-action flag flips to true.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startInForm]);

  const openNewForm = () => {
    setDraft(createEmptyDraft());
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
        err instanceof Error ? err.message : 'Impossible de charger cette photo.'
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
    setDraft((prev) =>
      prev.swatches.length <= 1
        ? prev
        : { ...prev, swatches: prev.swatches.filter((_, idx) => idx !== index) }
    );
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
      id: (s.id || `swatch-${idx}-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '-'),
      name: s.name.trim() || `Coloris ${idx + 1}`,
    }));

    const finalProduct: Product = {
      ...draft,
      name: cleanName,
      priceXof: Math.round(draft.priceXof),
      craftHours: Math.max(1, Math.round(draft.craftHours || 1)),
      featuredRank: Math.max(0, Math.min(10000, Math.round(draft.featuredRank || 0))),
      shortDescription: cleanShort || cleanFull,
      description: cleanFull || cleanShort,
      imageAlt: draft.imageAlt.trim() || cleanName,
      swatches:
        cleanedSwatches.length > 0
          ? cleanedSwatches
          : [{ id: 'defaut', name: 'Coloris unique', hex: '#EDE6DB', inStock: true }],
    };

    setSaving(true);
    setFormError('');
    try {
      await onSaveProduct(finalProduct, isCreating);
      onNotify({
        type: 'success',
        message: isCreating
          ? `« ${finalProduct.name} » publiée dans la boutique.`
          : `« ${finalProduct.name} » mise à jour.`,
      });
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

  const handleDuplicate = (product: Product) => {
    setDraft({
      ...product,
      id: `creation-${Date.now()}`,
      name: `${product.name} (copie)`.slice(0, 120),
      featuredRank: 0,
      swatches: product.swatches.map((s) => ({ ...s })),
    });
    setIsCreating(true);
    setFormError('');
    setImageNotice('');
    setView('form');
  };

  const handleExportJson = () => {
    downloadFile(
      'theaelisahouse-catalogue.json',
      JSON.stringify(products, null, 2),
      'application/json'
    );
    onNotify({ type: 'success', message: 'Catalogue exporté en JSON.' });
  };

  const handleSeedClick = async () => {
    setSaving(true);
    try {
      await onSeedDefaults();
      onNotify({
        type: 'success',
        message: 'Les 5 modèles de départ sont synchronisés en temps réel.',
      });
    } catch {
      onNotify({
        type: 'error',
        message: 'Impossible d’importer les modèles initiaux.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    try {
      await onDeleteProduct(product.id);
      setConfirmDeleteId(null);
      onNotify({ type: 'success', message: `« ${product.name} » supprimée.` });
    } catch {
      onNotify({ type: 'error', message: 'La suppression a échoué.' });
    }
  };

  const filteredProducts = products.filter((product) => {
    const query = search.trim().toLowerCase();
    const matchesQuery =
      !query ||
      product.name.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query) ||
      product.shortDescription.toLowerCase().includes(query);
    return (
      matchesQuery &&
      (categoryFilter === 'all' || product.category === categoryFilter) &&
      (availabilityFilter === 'all' || product.availabilityLabel === availabilityFilter)
    );
  });

  if (view === 'form') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setView('list');
              setFormError('');
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#705660] hover:text-[#35232A] transition-tactile cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Retour au catalogue
          </button>
          <h2 className="font-display text-2xl text-[#35232A]">
            {isCreating ? 'Publier une création' : 'Modifier la création'}
          </h2>
        </div>

        <form
          id="admin-product-form"
          onSubmit={handleSubmit}
          className="p-6 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-6"
        >
          {/* Photo */}
          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-[#35232A]">
              Photo de la création
            </label>
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-32 h-28 bg-[#F6ECEF] border border-[#E8D5DB] rounded-sm overflow-hidden shrink-0">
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
                    Importer depuis mon appareil
                  </button>
                  {draft.image && (
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, image: '' }))}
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
                  className="w-full px-3 py-2 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-xs text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                />
                {imageNotice && (
                  <p className="text-xs text-[#705660]">{imageNotice}</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-name" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Nom de l’article *
              </label>
              <input
                id="admin-name"
                type="text"
                required
                maxLength={120}
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Ex. : Sac Pétale d’Été"
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
              />
            </div>
            <div>
              <label htmlFor="admin-category" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Catégorie
              </label>
              <select
                id="admin-category"
                value={draft.category}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    category: e.target.value as ProductCategory,
                  }))
                }
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60] cursor-pointer"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="admin-price" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Prix (FCFA) *
              </label>
              <input
                id="admin-price"
                type="number"
                min={500}
                step={500}
                required
                value={draft.priceXof}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, priceXof: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60] tabular-nums"
              />
              {draft.priceXof > 0 && (
                <p className="text-[11px] text-[#705660] mt-1 tabular-nums">
                  ≈ {formatMoney(draft.priceXof, 'EUR')} · {formatMoney(draft.priceXof, currency)}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="admin-availability" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Disponibilité
              </label>
              <select
                id="admin-availability"
                value={draft.availabilityLabel}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, availabilityLabel: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60] cursor-pointer"
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="admin-hours" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Heures de travail
              </label>
              <input
                id="admin-hours"
                type="number"
                min={1}
                max={500}
                value={draft.craftHours}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, craftHours: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="admin-rank" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Ordre d’affichage
              </label>
              <input
                id="admin-rank"
                type="number"
                min={0}
                max={10000}
                value={draft.featuredRank}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, featuredRank: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-short-desc" className="block text-sm font-medium text-[#35232A] mb-1.5">
              Description courte (carte boutique) *
            </label>
            <input
              id="admin-short-desc"
              type="text"
              required
              maxLength={240}
              value={draft.shortDescription}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, shortDescription: e.target.value }))
              }
              placeholder="Ex. : Petit sac rond en coton rose poudré, doublé main."
              className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
            />
          </div>

          <div>
            <label htmlFor="admin-full-desc" className="block text-sm font-medium text-[#35232A] mb-1.5">
              Description détaillée (fiche article) *
            </label>
            <textarea
              id="admin-full-desc"
              rows={3}
              required
              maxLength={2000}
              value={draft.description}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Décrivez le rendu, les occasions de le porter, les finitions…"
              className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-composition" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Composition
              </label>
              <input
                id="admin-composition"
                type="text"
                maxLength={200}
                value={draft.composition}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, composition: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
              />
            </div>
            <div>
              <label htmlFor="admin-dimensions" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Dimensions / Taille
              </label>
              <input
                id="admin-dimensions"
                type="text"
                maxLength={200}
                value={draft.dimensions}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, dimensions: e.target.value }))
                }
                placeholder="Ex. : 25 cm × 20 cm · Bandoulière 110 cm"
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
              />
            </div>
            <div>
              <label htmlFor="admin-stitch" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Point utilisé
              </label>
              <input
                id="admin-stitch"
                type="text"
                maxLength={120}
                value={draft.stitchName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, stitchName: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
              />
            </div>
            <div>
              <label htmlFor="admin-care" className="block text-sm font-medium text-[#35232A] mb-1.5">
                Entretien
              </label>
              <input
                id="admin-care"
                type="text"
                maxLength={300}
                value={draft.care}
                onChange={(e) => setDraft((prev) => ({ ...prev, care: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-image-alt" className="block text-sm font-medium text-[#35232A] mb-1.5">
              Texte alternatif de la photo (accessibilité)
            </label>
            <input
              id="admin-image-alt"
              type="text"
              maxLength={300}
              value={draft.imageAlt}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, imageAlt: e.target.value }))
              }
              placeholder="Description de la photo pour les lecteurs d’écran"
              className="w-full px-3.5 py-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
            />
          </div>

          {/* Swatches */}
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
                  Ajouter un coloris
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {draft.swatches.map((swatch, idx) => (
                <div
                  key={`${swatch.id}-${idx}`}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2.5 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm"
                >
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(swatch.hex) ? swatch.hex : '#EDE6DB'}
                    aria-label={`Couleur du coloris ${idx + 1}`}
                    onChange={(e) => handleSwatchChange(idx, { hex: e.target.value })}
                    className="w-8 h-8 rounded-sm border border-[#E8D5DB] cursor-pointer shrink-0 bg-transparent"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    value={swatch.name}
                    aria-label={`Nom du coloris ${idx + 1}`}
                    onChange={(e) => handleSwatchChange(idx, { name: e.target.value })}
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-xs focus:border-[#9F3E60]"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#705660] whitespace-nowrap cursor-pointer">
                    <input
                      type="checkbox"
                      checked={swatch.inStock}
                      onChange={(e) =>
                        handleSwatchChange(idx, { inStock: e.target.checked })
                      }
                      className="accent-[#9F3E60]"
                    />
                    En stock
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

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#E8D5DB]">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setView('list');
                setFormError('');
              }}
              className="px-5 py-2.5 min-h-[42px] border border-[#E8D5DB] text-[#35232A] text-sm font-medium rounded-sm hover:bg-[#F6ECEF] transition-tactile cursor-pointer disabled:opacity-60"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 min-h-[42px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer disabled:opacity-60"
            >
              {saving
                ? 'Enregistrement…'
                : isCreating
                  ? 'Publier dans la boutique'
                  : 'Enregistrer les modifications'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!isCatalogSeeded && (
        <div className="p-5 bg-[#FBE9EF]/80 border border-[#E2BCC9] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#35232A]">
              Le catalogue en ligne est encore vide
            </p>
            <p className="text-xs text-[#705660]">
              Importez les 5 modèles de départ pour démarrer, ou publiez votre première création.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSeedClick}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] bg-[#9F3E60] text-[#FDF8F9] text-xs font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {saving ? 'Import en cours…' : 'Importer les 5 modèles'}
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#705660] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une création…"
              aria-label="Rechercher dans le catalogue"
              className="w-full sm:w-60 pl-9 pr-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | ProductCategory)
            }
            aria-label="Filtrer par catégorie"
            className="px-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm cursor-pointer"
          >
            <option value="all">Toutes catégories</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            aria-label="Filtrer par disponibilité"
            className="px-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm cursor-pointer"
          >
            <option value="all">Toutes disponibilités</option>
            {AVAILABILITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Exporter JSON
          </button>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nouvelle création
          </button>
        </div>
      </div>

      <p className="text-xs text-[#705660] tabular-nums">
        {filteredProducts.length} création{filteredProducts.length > 1 ? 's' : ''} affichée
        {filteredProducts.length > 1 ? 's' : ''} sur {isCatalogSeeded ? products.length : 0} en ligne
      </p>

      {filteredProducts.length === 0 ? (
        <div className="py-16 text-center bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-2">
          <p className="font-display text-xl text-[#35232A]">Aucune création trouvée</p>
          <p className="text-xs text-[#705660]">
            Ajustez vos filtres ou publiez une nouvelle pièce.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
          {filteredProducts.map((product) => (
            <article
              key={product.id}
              className="bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#F6ECEF] relative">
                <ResilientImage
                  src={product.image}
                  alt={product.imageAlt}
                  fallbackLabel={product.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#FDF8F9]/95 text-[#35232A] text-[11px] font-medium rounded-sm border border-[#E8D5DB]">
                  {product.availabilityLabel}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#35232A] truncate">
                      {product.name}
                    </h3>
                    <p className="text-xs text-[#705660] mt-0.5">
                      {product.category} · Ordre {product.featuredRank}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#35232A] tabular-nums shrink-0">
                    {formatMoney(product.priceXof, 'XOF')}
                  </span>
                </div>
                <p className="text-xs text-[#705660] line-clamp-2">
                  {product.shortDescription}
                </p>
                <div className="flex items-center gap-1.5 pt-1">
                  {product.swatches.slice(0, 6).map((swatch) => (
                    <span
                      key={swatch.id}
                      title={swatch.name}
                      className="inline-block w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                  <span className="ml-1 text-[11px] text-[#705660] tabular-nums">
                    {product.swatches.length} coloris
                  </span>
                </div>

                <div className="mt-auto pt-3 border-t border-[#E8D5DB] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditForm(product)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] border border-[#E8D5DB] bg-[#FDF8F9] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#FBE9EF] transition-tactile cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(product)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] border border-[#E8D5DB] bg-[#FDF8F9] text-[#705660] text-xs font-medium rounded-sm hover:text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Dupliquer
                  </button>
                  {confirmDeleteId === product.id ? (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 text-xs text-[#705660] cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(product)}
                        className="px-3 py-2 min-h-[36px] bg-[#7A271A] text-[#FDF8F9] text-xs font-medium rounded-sm cursor-pointer"
                      >
                        Supprimer ?
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.id)}
                      aria-label={`Supprimer ${product.name}`}
                      className="ml-auto inline-flex items-center justify-center w-9 h-9 border border-[#E8D5DB] bg-[#FDF8F9] text-[#705660] hover:text-[#7A271A] hover:border-[#E8C5C1] rounded-sm transition-tactile cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
