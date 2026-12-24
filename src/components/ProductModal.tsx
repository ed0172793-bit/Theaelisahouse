import { useEffect, useState } from 'react';
import { Check, Heart, Minus, Plus, X } from 'lucide-react';
import { CurrencyCode, Product } from '../types/store';
import {
  formatMoney,
  FREE_SHIPPING_THRESHOLD_XOF,
} from '../data/products';
import { ResilientImage } from './ResilientImage';

interface ProductModalProps {
  product: Product | null;
  currency: CurrencyCode;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (productId: string) => void;
  onAddToCart: (productId: string, swatchId: string, quantity: number) => void;
}

export function ProductModal({
  product,
  currency,
  isFavorite,
  onClose,
  onToggleFavorite,
  onAddToCart,
}: ProductModalProps) {
  const [selectedSwatchId, setSelectedSwatchId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!product) return;
    const firstAvailable =
      product.swatches.find((s) => s.inStock) || product.swatches[0];
    setSelectedSwatchId(firstAvailable.id);
    setQuantity(1);
    setJustAdded(false);
  }, [product]);

  useEffect(() => {
    if (!product) return;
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
  }, [product, onClose]);

  if (!product) return null;

  const activeSwatch =
    product.swatches.find((s) => s.id === selectedSwatchId) || product.swatches[0];

  const handleAdd = () => {
    if (!activeSwatch.inStock) return;
    onAddToCart(product.id, activeSwatch.id, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-[#35232A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in relative w-full max-w-[980px] max-h-[92vh] overflow-y-auto bg-[#FDF8F9] rounded-t-md sm:rounded-sm border border-[#E8D5DB] shadow-2xl shadow-[#35232A]/15 grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fiche produit"
          className="absolute top-4 right-4 z-10 inline-flex items-center justify-center w-10 h-10 bg-[#FDF8F9]/90 hover:bg-[#F6ECEF] text-[#35232A] rounded-sm border border-[#E8D5DB] transition-tactile cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Left Image Column */}
        <div className="md:col-span-6 bg-[#F6ECEF] flex items-center justify-center md:sticky md:top-0">
          <div className="w-full aspect-[4/3] md:aspect-auto md:h-full">
            <ResilientImage
              src={product.image}
              alt={product.imageAlt}
              fallbackLabel={product.name}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col gap-6">
          <div className="pr-10">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#705660] mb-2">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>{product.availabilityLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.craftHours} h de travail</span>
            </div>

            <h2
              id="product-modal-title"
              className="font-display text-3xl font-normal tracking-tight text-[#35232A] balance-text"
            >
              {product.name}
            </h2>

            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <p className="text-xl font-medium text-[#35232A] tabular-nums">
                {formatMoney(product.priceXof, currency)}
              </p>
              {currency !== 'XOF' && (
                <span className="text-xs text-[#705660] tabular-nums">
                  ({formatMoney(product.priceXof, 'XOF')})
                </span>
              )}
            </div>
          </div>

          <p className="text-[15px] leading-relaxed text-[#705660]">
            {product.description}
          </p>

          {/* Swatch selector */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-[#35232A]">Coloris du fil</span>
              <span className="text-[#705660]">
                {activeSwatch.name}
                {!activeSwatch.inStock ? ' (épuisé)' : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {product.swatches.map((swatch) => {
                const isSelected = swatch.id === activeSwatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => setSelectedSwatchId(swatch.id)}
                    aria-label={`${swatch.name}${swatch.inStock ? '' : ' — épuisé'}`}
                    aria-pressed={isSelected}
                    className={`group relative w-10 h-10 rounded-full p-0.5 transition-tactile cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#9F3E60] ring-offset-2 ring-offset-[#FDF8F9]'
                        : 'ring-1 ring-[#E8D5DB] hover:ring-[#705660]'
                    } ${!swatch.inStock ? 'opacity-45' : ''}`}
                  >
                    <span
                      className="block w-full h-full rounded-full border border-black/10"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity + Buy CTA */}
          <div className="flex flex-col sm:flex-row items-stretch gap-3 pt-1">
            <div className="inline-flex items-center justify-between border border-[#E8D5DB] bg-[#FFFFFF] rounded-sm sm:w-32 shrink-0">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Diminuer la quantité"
                className="w-10 h-11 flex items-center justify-center text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="text-sm font-medium tabular-nums select-none">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                aria-label="Augmenter la quantité"
                className="w-10 h-11 flex items-center justify-center text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={!activeSwatch.inStock}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-medium rounded-sm transition-tactile whitespace-nowrap cursor-pointer ${
                !activeSwatch.inStock
                  ? 'bg-[#E8D5DB] text-[#705660] cursor-not-allowed'
                  : justAdded
                    ? 'bg-[#82314D] text-[#FDF8F9]'
                    : 'bg-[#9F3E60] text-[#FDF8F9] hover:bg-[#82314D]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Ajouté au panier</span>
                </>
              ) : activeSwatch.inStock ? (
                <span className="tabular-nums">
                  Ajouter · {formatMoney(product.priceXof * quantity, currency)}
                </span>
              ) : (
                <span>Coloris épuisé</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(product.id)}
              aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              aria-pressed={isFavorite}
              className={`inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-sm border transition-tactile cursor-pointer ${
                isFavorite
                  ? 'border-[#9F3E60] bg-[#FBE9EF] text-[#9F3E60]'
                  : 'border-[#E8D5DB] bg-[#FFFFFF] text-[#705660] hover:text-[#35232A] hover:border-[#705660]'
              }`}
            >
              <Heart
                className="w-4 h-4"
                fill={isFavorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
          </div>

          <p className="text-xs text-[#705660] tabular-nums">
            Expédition soignée sous 48 h · Livraison offerte dès{' '}
            {formatMoney(FREE_SHIPPING_THRESHOLD_XOF, currency)}.
          </p>

          {/* Hairline-separated details */}
          <dl className="border-t border-[#E8D5DB] divide-y divide-[#E8D5DB] text-sm">
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-[#705660]">Point utilisé</dt>
              <dd className="sm:col-span-2 text-[#35232A]">{product.stitchName}</dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-[#705660]">Composition</dt>
              <dd className="sm:col-span-2 text-[#35232A]">{product.composition}</dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-[#705660]">Dimensions</dt>
              <dd className="sm:col-span-2 text-[#35232A] tabular-nums">
                {product.dimensions}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-[#705660]">Entretien</dt>
              <dd className="sm:col-span-2 text-[#35232A]">{product.care}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
