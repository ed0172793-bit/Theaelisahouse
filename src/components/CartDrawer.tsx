import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  CartItem,
  CurrencyCode,
  OrderRecord,
  PaymentMethod,
  Product,
  ShippingDetails,
} from '../types/store';
import {
  CURRENCIES,
  formatMoney,
  FREE_SHIPPING_THRESHOLD_XOF,
  STANDARD_SHIPPING_FEE_XOF,
} from '../data/products';
import { ResilientImage } from './ResilientImage';
import { EMAIL_PATTERN } from '../lib/localStore';
import { openWhatsApp, WHATSAPP_NUMBER_DISPLAY } from '../lib/whatsapp';

interface CartDrawerProps {
  isOpen: boolean;
  currency: CurrencyCode;
  items: CartItem[];
  products: Product[];
  onCurrencyChange: (currency: CurrencyCode) => void;
  onClose: () => void;
  onUpdateQuantity: (productId: string, swatchId: string, delta: number) => void;
  onRemoveItem: (productId: string, swatchId: string) => void;
  onPlaceOrder: (
    shipping: ShippingDetails,
    paymentMethod: PaymentMethod
  ) => OrderRecord;
  onViewOrders: () => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmed';

const INITIAL_SHIPPING: ShippingDetails = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  postalCode: '',
  city: '',
  notes: '',
};

export function CartDrawer({
  isOpen,
  currency,
  items,
  products,
  onCurrencyChange,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onPlaceOrder,
  onViewOrders,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [shipping, setShipping] = useState<ShippingDetails>(INITIAL_SHIPPING);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (step === 'confirmed' && items.length > 0) {
      setStep('cart');
      setConfirmedOrder(null);
    }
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
  }, [isOpen, onClose, items.length, step]);

  if (!isOpen) return null;

  const resolvedItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const swatch =
        product.swatches.find((s) => s.id === item.swatchId) ||
        product.swatches[0];
      return { item, product, swatch };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotalXof = resolvedItems.reduce(
    (sum, entry) => sum + entry.product.priceXof * entry.item.quantity,
    0
  );
  const qualifiesFreeShipping = subtotalXof >= FREE_SHIPPING_THRESHOLD_XOF;
  const shippingFeeXof =
    resolvedItems.length === 0 || qualifiesFreeShipping
      ? 0
      : STANDARD_SHIPPING_FEE_XOF;
  const totalXof = subtotalXof + shippingFeeXof;
  const remainingForFreeShippingXof = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_XOF - subtotalXof
  );
  const progressPercent = Math.min(
    100,
    Math.round((subtotalXof / FREE_SHIPPING_THRESHOLD_XOF) * 100)
  );

  const buildOrderWhatsAppMessage = (order: OrderRecord): string => {
    const lines = order.items.map(
      (item) =>
        `- ${item.quantity} × ${item.name} (${item.swatchName}) — ${formatMoney(item.unitPriceXof * item.quantity, order.currencyCode)}`
    );
    const paymentLabel =
      order.paymentMethod === 'cod'
        ? 'Paiement à la livraison'
        : 'Virement ou Mobile Money';
    const shippingLine = `${order.shipping.address}, ${order.shipping.city}${order.shipping.postalCode ? ` (${order.shipping.postalCode})` : ''}`;

    return [
      'Bonjour Theaelisahouse ✨',
      `Je souhaite confirmer ma commande *${order.id}*.`,
      '',
      '*Récapitulatif*',
      ...lines,
      '',
      `*Sous-total :* ${formatMoney(order.subtotalXof, order.currencyCode)}`,
      `*Livraison :* ${order.shippingFeeXof === 0 ? 'Offerte' : formatMoney(order.shippingFeeXof, order.currencyCode)}`,
      `*Total :* ${formatMoney(order.totalXof, order.currencyCode)}`,
      '',
      '*Livraison*',
      `Nom : ${order.shipping.fullName}`,
      `Téléphone : ${order.shipping.phone}`,
      `E-mail : ${order.shipping.email}`,
      `Adresse : ${shippingLine}`,
      ...(order.shipping.notes ? [`Note : ${order.shipping.notes}`] : []),
      '',
      `*Mode de règlement :* ${paymentLabel}`,
      '',
      'Merci beaucoup.',
    ].join('\n');
  };

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    setFormError('');
    onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (
      !shipping.fullName.trim() ||
      !shipping.email.trim() ||
      !shipping.phone.trim() ||
      !shipping.address.trim() ||
      !shipping.city.trim()
    ) {
      setFormError('Merci de renseigner tous les champs obligatoires de livraison.');
      return;
    }
    if (!EMAIL_PATTERN.test(shipping.email.trim())) {
      setFormError('Veuillez indiquer une adresse e-mail valide.');
      return;
    }
    setFormError('');
    const order = onPlaceOrder(shipping, paymentMethod);
    setConfirmedOrder(order);
    setShipping(INITIAL_SHIPPING);
    setStep('confirmed');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#35232A]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Panier et commande"
      onClick={handleClose}
    >
      <aside
        className="animate-drawer-in w-full max-w-[460px] h-full bg-[#FDF8F9] border-l border-[#E8D5DB] sm:rounded-l-3xl shadow-2xl shadow-[#35232A]/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[#E8D5DB] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setStep('cart');
                }}
                aria-label="Retour au panier"
                className="inline-flex items-center justify-center w-9 h-9 btn-lisse hover:bg-[#F6ECEF] text-[#35232A] transition-tactile cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <h2 className="font-display text-2xl font-normal text-[#35232A] truncate">
              {step === 'cart'
                ? 'Votre panier'
                : step === 'checkout'
                  ? 'Livraison & règlement'
                  : 'Commande enregistrée'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Fermer le panier"
            className="inline-flex items-center justify-center w-10 h-10 btn-lisse hover:bg-[#F6ECEF] text-[#35232A] transition-tactile cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Currency switcher & Free shipping bar */}
        {step === 'cart' && resolvedItems.length > 0 && (
          <div className="px-6 py-4 bg-[#F6ECEF]/80 border-b border-[#E8D5DB] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[#35232A] tabular-nums">
                {qualifiesFreeShipping
                  ? 'La livraison suivie est offerte sur votre commande.'
                  : `Plus que ${formatMoney(remainingForFreeShippingXof, currency)} pour la livraison offerte.`}
              </p>
              <label className="sr-only" htmlFor="drawer-currency">
                Devise d’affichage
              </label>
              <select
                id="drawer-currency"
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                className="px-2 py-1 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-xs font-medium text-[#35232A] focus:border-[#9F3E60] cursor-pointer shrink-0"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full h-1.5 bg-[#E8D5DB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#9F3E60] transition-tactile"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {step === 'cart' && (
            <>
              {resolvedItems.length === 0 ? (
                <div className="py-16 text-center flex flex-col items-center gap-4">
                  <p className="font-display text-xl text-[#35232A]">
                    Votre panier est encore vide.
                  </p>
                  <p className="text-sm text-[#705660] max-w-[30ch]">
                    Parcourez nos pièces crochetées chez Theaelisahouse pour composer votre commande.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-2 px-5 py-2.5 min-h-[40px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile cursor-pointer"
                  >
                    Voir la boutique
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#E8D5DB]">
                  {resolvedItems.map(({ item, product, swatch }) => (
                    <li
                      key={`${item.productId}-${item.swatchId}`}
                      className="py-5 first:pt-0 flex gap-4"
                    >
                      <div className="w-20 h-20 bg-[#F6ECEF] rounded-sm overflow-hidden shrink-0">
                        <ResilientImage
                          src={product.image}
                          alt={product.imageAlt}
                          fallbackLabel={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[#35232A] truncate">
                              {product.name}
                            </h3>
                            <p className="text-xs text-[#705660] mt-0.5 flex items-center gap-1.5">
                              <span
                                className="inline-block w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: swatch.hex }}
                                aria-hidden="true"
                              />
                              <span>{swatch.name}</span>
                            </p>
                          </div>
                          <span className="text-sm font-medium text-[#35232A] tabular-nums shrink-0">
                            {formatMoney(
                              product.priceXof * item.quantity,
                              currency
                            )}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center border border-[#E8D5DB] bg-[#FFFFFF] rounded-sm">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuantity(item.productId, item.swatchId, -1)
                              }
                              aria-label={`Retirer un exemplaire de ${product.name}`}
                              className="w-8 h-8 flex items-center justify-center text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-7 text-center text-xs font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuantity(item.productId, item.swatchId, 1)
                              }
                              aria-label={`Ajouter un exemplaire de ${product.name}`}
                              className="w-8 h-8 flex items-center justify-center text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onRemoveItem(item.productId, item.swatchId)
                            }
                            aria-label={`Supprimer ${product.name}`}
                            className="inline-flex items-center gap-1.5 text-xs text-[#705660] hover:text-[#35232A] transition-tactile cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Retirer</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form
              id="checkout-form"
              onSubmit={handleSubmit}
              className="flex flex-col gap-5"
            >
              <div className="space-y-4">
                <p className="text-xs text-[#705660] leading-relaxed">
                  Vos informations servent à préparer la commande. La validation finale se fait sur WhatsApp avec l’atelier, en un seul message.
                </p>

                <div>
                  <label
                    htmlFor="ship-name"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Nom complet *
                  </label>
                  <input
                    id="ship-name"
                    type="text"
                    required
                    value={shipping.fullName}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, fullName: e.target.value }))
                    }
                    placeholder="Aminata Diallo"
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="ship-email"
                      className="block text-sm font-medium text-[#35232A] mb-1.5"
                    >
                      E-mail *
                    </label>
                    <input
                      id="ship-email"
                      type="email"
                      required
                      value={shipping.email}
                      onChange={(e) =>
                        setShipping((s) => ({ ...s, email: e.target.value }))
                      }
                      placeholder="aminata@exemple.com"
                      className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ship-phone"
                      className="block text-sm font-medium text-[#35232A] mb-1.5"
                    >
                      Téléphone / WhatsApp *
                    </label>
                    <input
                      id="ship-phone"
                      type="tel"
                      required
                      value={shipping.phone}
                      onChange={(e) =>
                        setShipping((s) => ({ ...s, phone: e.target.value }))
                      }
                      placeholder="+221 70 12 34 56"
                      className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ship-address"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Quartier / Adresse *
                  </label>
                  <input
                    id="ship-address"
                    type="text"
                    required
                    value={shipping.address}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, address: e.target.value }))
                    }
                    placeholder="Cocody, Rue des Jardins"
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                  />
                </div>

                <div className="grid grid-cols-5 gap-4">
                  <div className="col-span-3">
                    <label
                      htmlFor="ship-city"
                      className="block text-sm font-medium text-[#35232A] mb-1.5"
                    >
                      Ville *
                    </label>
                    <input
                      id="ship-city"
                      type="text"
                      required
                      value={shipping.city}
                      onChange={(e) =>
                        setShipping((s) => ({ ...s, city: e.target.value }))
                      }
                      placeholder="Abidjan"
                      className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                    />
                  </div>
                  <div className="col-span-2">
                    <label
                      htmlFor="ship-postal"
                      className="block text-sm font-medium text-[#35232A] mb-1.5"
                    >
                      Code postal
                    </label>
                    <input
                      id="ship-postal"
                      type="text"
                      value={shipping.postalCode}
                      onChange={(e) =>
                        setShipping((s) => ({ ...s, postalCode: e.target.value }))
                      }
                      placeholder="Optionnel"
                      className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ship-notes"
                    className="block text-sm font-medium text-[#35232A] mb-1.5"
                  >
                    Note pour l’atelier (taille, mot cadeau)
                  </label>
                  <textarea
                    id="ship-notes"
                    rows={2}
                    value={shipping.notes}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, notes: e.target.value }))
                    }
                    placeholder="Ex. : taille M pour le cardigan, joli paquet cadeau."
                    className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60] resize-none"
                  />
                </div>
              </div>

              {/* Payment method selector */}
              <fieldset className="pt-2 border-t border-[#E8D5DB]">
                <legend className="text-sm font-medium text-[#35232A] mb-3">
                  Mode de règlement
                </legend>
                <div className="grid grid-cols-1 gap-2.5">
                  <label
                    className={`flex items-start gap-3 p-3.5 border rounded-sm cursor-pointer transition-tactile ${
                      paymentMethod === 'cod'
                        ? 'border-[#9F3E60] bg-[#FBE9EF]/65'
                        : 'border-[#E8D5DB] bg-[#FFFFFF]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                      className="mt-1 accent-[#9F3E60]"
                    />
                    <span className="text-sm">
                      <span className="block font-medium text-[#35232A]">
                        Paiement à la livraison
                      </span>
                      <span className="block text-xs text-[#705660] mt-0.5">
                        Réglez en espèces ou Mobile Money à la réception du colis.
                      </span>
                    </span>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 border rounded-sm cursor-pointer transition-tactile ${
                      paymentMethod === 'transfer'
                        ? 'border-[#9F3E60] bg-[#FBE9EF]/65'
                        : 'border-[#E8D5DB] bg-[#FFFFFF]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="transfer"
                      checked={paymentMethod === 'transfer'}
                      onChange={() => setPaymentMethod('transfer')}
                      className="mt-1 accent-[#9F3E60]"
                    />
                    <span className="text-sm">
                      <span className="block font-medium text-[#35232A]">
                        Virement ou Mobile Money
                      </span>
                      <span className="block text-xs text-[#705660] mt-0.5">
                        Coordonnées envoyées avec la confirmation de commande.
                      </span>
                    </span>
                  </label>
                </div>
              </fieldset>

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

          {step === 'confirmed' && confirmedOrder && (
            <div className="py-4 flex flex-col gap-6">
              <div className="flex items-start gap-3 p-4 bg-[#FBE9EF]/80 border border-[#E8C5D1] rounded-2xl">
                <CheckCircle2
                  className="w-5 h-5 text-[#9F3E60] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-sm">
                  <p className="font-medium text-[#35232A] tabular-nums">
                    Commande {confirmedOrder.id} prête à être envoyée
                  </p>
                  <p className="text-[#705660] mt-1 leading-relaxed">
                    Merci {confirmedOrder.shipping.fullName}. Il ne reste plus qu’à valider votre commande sur WhatsApp pour la transmettre à l’atelier.
                  </p>
                </div>
              </div>

              <div className="border-t border-[#E8D5DB] pt-4 space-y-3 text-sm">
                <p className="font-medium text-[#35232A]">Récapitulatif</p>
                <ul className="space-y-2">
                  {confirmedOrder.items.map((item, idx) => (
                    <li
                      key={`${item.productId}-${idx}`}
                      className="flex justify-between gap-4 text-[#705660]"
                    >
                      <span className="truncate">
                        {item.quantity} × {item.name} ({item.swatchName})
                      </span>
                      <span className="tabular-nums text-[#35232A] shrink-0">
                        {formatMoney(item.unitPriceXof * item.quantity, currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-[#E8D5DB] pt-3 flex justify-between font-medium text-[#35232A] tabular-nums">
                  <span>Total TTC</span>
                  <span>{formatMoney(confirmedOrder.totalXof, currency)}</span>
                </div>
                {currency !== 'XOF' && (
                  <p className="text-xs text-[#705660] tabular-nums">
                    Équivalent principal : {formatMoney(confirmedOrder.totalXof, 'XOF')}
                  </p>
                )}

                <div className="pt-2 text-xs text-[#705660] space-y-1.5 leading-relaxed">
                  <p><span className="text-[#35232A]">Livraison :</span> {confirmedOrder.shipping.address}, {confirmedOrder.shipping.city}{confirmedOrder.shipping.postalCode ? ` (${confirmedOrder.shipping.postalCode})` : ''}</p>
                  <p><span className="text-[#35232A]">Règlement :</span> {confirmedOrder.paymentMethod === 'cod' ? 'Paiement à la livraison' : 'Virement ou Mobile Money'}</p>
                  <p><span className="text-[#35232A]">WhatsApp atelier :</span> {WHATSAPP_NUMBER_DISPLAY}</p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => openWhatsApp(buildOrderWhatsAppMessage(confirmedOrder))}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Finaliser sur WhatsApp</span>
                </button>
                <p className="text-[11px] text-[#705660] text-center leading-relaxed px-2">
                  Le message récapitulatif s’ouvre prêt à être envoyé. Vous pourrez encore le modifier avant l’envoi.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onViewOrders();
                  }}
                  className="w-full px-5 py-3 min-h-[44px] border border-[#E8D5DB] text-[#35232A] text-sm font-medium btn-lisse hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
                >
                  Voir mes commandes
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full px-5 py-2.5 min-h-[40px] text-[#705660] text-sm font-medium hover:text-[#35232A] transition-tactile cursor-pointer"
                >
                  Retour à la boutique
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer Totals */}
        {step !== 'confirmed' && resolvedItems.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E8D5DB] bg-[#FDF8F9] space-y-4">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#705660]">
                <dt>Sous-total</dt>
                <dd className="tabular-nums text-[#35232A]">
                  {formatMoney(subtotalXof, currency)}
                </dd>
              </div>
              <div className="flex justify-between text-[#705660]">
                <dt>Livraison suivie</dt>
                <dd className="tabular-nums text-[#35232A]">
                  {shippingFeeXof === 0
                    ? 'Offerte'
                    : formatMoney(shippingFeeXof, currency)}
                </dd>
              </div>
              <div className="flex justify-between font-semibold text-base text-[#35232A] pt-2 border-t border-[#E8D5DB]">
                <dt>Total TTC</dt>
                <dd className="tabular-nums">{formatMoney(totalXof, currency)}</dd>
              </div>
              {currency !== 'XOF' && (
                <p className="text-[11px] text-[#705660] tabular-nums">
                  Montant de référence : {formatMoney(totalXof, 'XOF')}
                </p>
              )}
            </dl>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full px-6 py-3 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile cursor-pointer"
              >
                Passer la commande
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                className="w-full px-6 py-3 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile cursor-pointer tabular-nums"
              >
                Valider la commande · {formatMoney(totalXof, currency)}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
