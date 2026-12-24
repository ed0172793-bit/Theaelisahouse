import { useEffect, useState } from 'react';
import { Heart, ShoppingBag, X } from 'lucide-react';
import { CurrencyCode, CustomRequest, OrderRecord, Product } from '../types/store';
import { formatMoney, formatShortDate } from '../data/products';
import { ResilientImage } from './ResilientImage';

interface OrdersDrawerProps {
  isOpen: boolean;
  currency: CurrencyCode;
  initialTab?: 'orders' | 'favorites' | 'custom';
  orders: OrderRecord[];
  favoriteIds: string[];
  customRequests: CustomRequest[];
  products: Product[];
  onClose: () => void;
  onToggleFavorite: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (productId: string, swatchId: string) => void;
}

export function OrdersDrawer({
  isOpen,
  currency,
  initialTab = 'orders',
  orders,
  favoriteIds,
  customRequests,
  products,
  onClose,
  onToggleFavorite,
  onSelectProduct,
  onQuickAdd,
}: OrdersDrawerProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'favorites' | 'custom'>(
    initialTab
  );

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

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

  const favoriteProducts = products.filter((p) => favoriteIds.includes(p.id));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#35232A]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Suivi des commandes et favoris"
      onClick={onClose}
    >
      <aside
        className="animate-drawer-in w-full max-w-[460px] h-full bg-[#FDF8F9] border-l border-[#E8D5DB] sm:rounded-l-3xl shadow-2xl shadow-[#35232A]/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E8D5DB] flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-normal text-[#35232A]">
            Votre espace
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex items-center justify-center w-10 h-10 btn-lisse hover:bg-[#F6ECEF] text-[#35232A] transition-tactile cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-6 py-3 border-b border-[#E8D5DB]">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6ECEF] rounded-sm">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`py-2 px-2 text-xs font-medium btn-lisse transition-tactile whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'orders'
                  ? 'bg-[#FFFFFF] text-[#35232A] shadow-xs'
                  : 'text-[#705660] hover:text-[#35232A]'
              }`}
            >
              Commandes ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('favorites')}
              className={`py-2 px-2 text-xs font-medium btn-lisse transition-tactile whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'favorites'
                  ? 'bg-[#FFFFFF] text-[#35232A] shadow-xs'
                  : 'text-[#705660] hover:text-[#35232A]'
              }`}
            >
              Favoris ({favoriteProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('custom')}
              className={`py-2 px-2 text-xs font-medium btn-lisse transition-tactile whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'custom'
                  ? 'bg-[#FFFFFF] text-[#35232A] shadow-xs'
                  : 'text-[#705660] hover:text-[#35232A]'
              }`}
            >
              Devis ({customRequests.length})
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {activeTab === 'orders' && (
            <>
              {orders.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-xl text-[#35232A]">
                    Aucune commande pour l’instant
                  </p>
                  <p className="text-sm text-[#705660]">
                    Vos commandes confirmées apparaîtront ici avec leur référence de suivi.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {orders.map((order) => (
                    <article
                      key={order.id}
                      className="p-4 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#35232A] tabular-nums">
                            Commande {order.id}
                          </p>
                          <p className="text-xs text-[#705660] mt-0.5">
                            {formatShortDate(order.createdAt)} · {order.status}
                          </p>
                        </div>
                        <span className="text-sm font-medium text-[#35232A] tabular-nums shrink-0">
                          {formatMoney(order.totalXof, currency)}
                        </span>
                      </div>

                      <ul className="border-t border-[#E8D5DB] pt-3 space-y-1.5 text-xs text-[#705660]">
                        {order.items.map((item, idx) => (
                          <li
                            key={`${order.id}-${idx}`}
                            className="flex justify-between gap-2"
                          >
                            <span className="truncate">
                              {item.quantity} × {item.name} — {item.swatchName}
                            </span>
                            <span className="tabular-nums text-[#35232A] shrink-0">
                              {formatMoney(
                                item.unitPriceXof * item.quantity,
                                currency
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <p className="text-xs text-[#705660] border-t border-[#E8D5DB] pt-2.5">
                        {order.shipping.city} ·{' '}
                        {order.paymentMethod === 'cod'
                          ? 'Paiement à la livraison'
                          : 'Virement ou Mobile Money'}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'favorites' && (
            <>
              {favoriteProducts.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-xl text-[#35232A]">
                    Votre sélection est vide
                  </p>
                  <p className="text-sm text-[#705660]">
                    Cliquez sur le cœur d’une création pour la conserver ici.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E8D5DB]">
                  {favoriteProducts.map((product) => {
                    const defaultSwatch =
                      product.swatches.find((s) => s.inStock) ||
                      product.swatches[0];
                    return (
                      <li key={product.id} className="py-4 first:pt-0 flex gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(product);
                          }}
                          className="w-20 h-20 bg-[#F6ECEF] btn-lisse overflow-hidden shrink-0 cursor-pointer"
                        >
                          <ResilientImage
                            src={product.image}
                            alt={product.imageAlt}
                            fallbackLabel={product.name}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onSelectProduct(product);
                              }}
                              className="text-left min-w-0 cursor-pointer"
                            >
                              <h3 className="text-sm font-semibold text-[#35232A] truncate">
                                {product.name}
                              </h3>
                              <p className="text-xs text-[#705660] mt-0.5 tabular-nums">
                                {formatMoney(product.priceXof, currency)}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(product.id)}
                              aria-label={`Retirer ${product.name} des favoris`}
                              className="p-1.5 text-[#9F3E60] hover:bg-[#F6ECEF] btn-lisse transition-tactile cursor-pointer"
                            >
                              <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onQuickAdd(product.id, defaultSwatch.id)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#9F3E60] text-[#FDF8F9] text-xs font-medium btn-lisse hover:bg-[#82314D] transition-tactile w-fit cursor-pointer"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ajouter au panier</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {activeTab === 'custom' && (
            <>
              {customRequests.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-xl text-[#35232A]">
                    Aucune demande enregistrée
                  </p>
                  <p className="text-sm text-[#705660]">
                    Envoyez une demande depuis la section Sur mesure pour recevoir une estimation de délai et de tarif.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {customRequests.map((req) => (
                    <article
                      key={req.id}
                      className="p-4 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#35232A] tabular-nums">
                            {req.creationType} · {req.id}
                          </p>
                          <p className="text-xs text-[#705660] mt-0.5">
                            {formatShortDate(req.createdAt)} · {req.status}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#35232A] tabular-nums shrink-0">
                          {req.budgetRange}
                        </span>
                      </div>
                      <p className="text-sm text-[#705660] leading-relaxed">
                        {req.details}
                      </p>
                      <p className="text-xs text-[#705660] pt-1 border-t border-[#E8D5DB]">
                        Coloris souhaité : {req.preferredColor}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
