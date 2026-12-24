import { useState } from 'react';
import {
  Copy,
  Download,
  Mail,
  MapPin,
  Phone,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { CurrencyCode, OrderRecord } from '../../types/store';
import { formatMoney } from '../../data/products';
import {
  AdminFeedback,
  buildMailto,
  copyText,
  exportOrdersCsv,
  formatDateTime,
  getStatusTone,
  ORDER_STATUS_OPTIONS,
  STATUS_TONE_CLASSES,
} from './adminUtils';

interface AdminOrdersProps {
  orders: OrderRecord[];
  currency: CurrencyCode;
  onNotify: (feedback: AdminFeedback) => void;
  onUpdateOrderStatus: (orderId: string, status: string) => Promise<void>;
}

export function AdminOrders({
  orders,
  currency,
  onNotify,
  onUpdateOrderStatus,
}: AdminOrdersProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = orders.filter((order) => {
    const query = search.trim().toLowerCase();
    const matchesQuery =
      !query ||
      order.id.toLowerCase().includes(query) ||
      order.shipping.fullName.toLowerCase().includes(query) ||
      order.shipping.phone.toLowerCase().includes(query) ||
      order.shipping.email.toLowerCase().includes(query) ||
      order.shipping.city.toLowerCase().includes(query);
    return (
      matchesQuery &&
      (statusFilter === 'all' || order.status === statusFilter)
    );
  });

  const handleStatusChange = async (order: OrderRecord, status: string) => {
    setUpdatingId(order.id);
    try {
      await onUpdateOrderStatus(order.id, status);
      onNotify({ type: 'success', message: `Commande ${order.id} · ${status}` });
    } catch {
      onNotify({ type: 'error', message: `Impossible de mettre à jour ${order.id}.` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopyRecap = async (order: OrderRecord) => {
    const lines = [
      `Commande ${order.id} — ${formatDateTime(order.createdAt)}`,
      `Statut : ${order.status}`,
      `Client : ${order.shipping.fullName}`,
      `Téléphone : ${order.shipping.phone}`,
      `E-mail : ${order.shipping.email}`,
      `Adresse : ${order.shipping.address}, ${order.shipping.postalCode || ''} ${order.shipping.city}`,
      order.shipping.notes ? `Note : ${order.shipping.notes}` : '',
      `Paiement : ${order.paymentMethod === 'cod' ? 'À la livraison' : 'Virement'}`,
      'Articles :',
      ...order.items.map(
        (item) =>
          `- ${item.quantity} × ${item.name} (${item.swatchName}) — ${formatMoney(item.unitPriceXof * item.quantity, 'XOF')}`
      ),
      `Sous-total : ${formatMoney(order.subtotalXof, 'XOF')}`,
      `Livraison : ${formatMoney(order.shippingFeeXof, 'XOF')}`,
      `Total : ${formatMoney(order.totalXof, 'XOF')}`,
    ].filter(Boolean);

    const ok = await copyText(lines.join('\n'));
    onNotify({
      type: ok ? 'success' : 'error',
      message: ok
        ? `Récapitulatif de ${order.id} copié.`
        : 'Copie impossible dans ce navigateur.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
              placeholder="Référence, nom, téléphone, ville…"
              aria-label="Rechercher une commande"
              className="w-full sm:w-72 pl-9 pr-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrer par statut de commande"
            className="px-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm cursor-pointer"
          >
            <option value="all">Tous les statuts</option>
            {ORDER_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            exportOrdersCsv(filtered);
            onNotify({ type: 'success', message: `${filtered.length} commande(s) exportée(s) en CSV.` });
          }}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#F6ECEF] transition-tactile cursor-pointer disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Exporter CSV
        </button>
      </div>

      <p className="text-xs text-[#705660] tabular-nums">
        {filtered.length} commande{filtered.length > 1 ? 's' : ''} affichée
        {filtered.length > 1 ? 's' : ''} sur {orders.length}
      </p>

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-2">
          <ShoppingBag className="w-7 h-7 text-[#9F3E60]/60 mx-auto" aria-hidden="true" />
          <p className="font-display text-xl text-[#35232A]">
            {orders.length === 0 ? 'Aucune commande reçue' : 'Aucune commande ne correspond'}
          </p>
          <p className="text-xs text-[#705660]">
            {orders.length === 0
              ? 'Les commandes passées depuis la boutique apparaîtront ici en direct.'
              : 'Essayez un autre mot-clé ou statut.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => (
            <article
              key={order.id}
              className="bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm overflow-hidden"
            >
              <div className="px-5 py-4 bg-[#F6ECEF]/60 border-b border-[#E8D5DB] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-sm font-semibold text-[#35232A] tabular-nums">
                    {order.id}
                  </h3>
                  <span
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-sm border ${STATUS_TONE_CLASSES[getStatusTone(order.status)]}`}
                  >
                    {order.status}
                  </span>
                  <span className="text-xs text-[#705660]">
                    {formatDateTime(order.createdAt)}
                  </span>
                </div>
                <span className="font-display text-xl text-[#35232A] tabular-nums">
                  {formatMoney(order.totalXof, 'XOF')}
                  {currency !== 'XOF' && (
                    <span className="ml-2 text-xs font-sans font-normal text-[#705660]">
                      ({formatMoney(order.totalXof, currency)})
                    </span>
                  )}
                </span>
              </div>

              <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Customer & delivery */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-[#35232A]">
                      {order.shipping.fullName}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#705660]">
                      <a
                        href={`tel:${order.shipping.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 hover:text-[#9F3E60] transition-tactile"
                      >
                        <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                        {order.shipping.phone}
                      </a>
                      <a
                        href={buildMailto(
                          order.shipping.email,
                          `Votre commande ${order.id} — Theaelisahouse`,
                          'Bonjour,\n\nMerci pour votre commande chez Theaelisahouse.\n\n'
                        )}
                        className="inline-flex items-center gap-1.5 hover:text-[#9F3E60] transition-tactile"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        {order.shipping.email}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 text-xs text-[#705660] leading-relaxed">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      {order.shipping.address},{' '}
                      {order.shipping.postalCode ? `${order.shipping.postalCode} ` : ''}
                      {order.shipping.city}
                    </span>
                  </div>

                  {order.shipping.notes && (
                    <p className="p-3 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-xs text-[#705660]">
                      <span className="font-medium text-[#35232A]">Note cliente : </span>
                      {order.shipping.notes}
                    </p>
                  )}

                  <p className="text-xs text-[#705660]">
                    Règlement :{' '}
                    <span className="font-medium text-[#35232A]">
                      {order.paymentMethod === 'cod'
                        ? 'Paiement à la livraison'
                        : 'Virement bancaire'}
                    </span>
                  </p>
                </div>

                {/* Items + actions */}
                <div className="space-y-3">
                  <ul className="divide-y divide-[#E8D5DB] border-t border-b border-[#E8D5DB]">
                    {order.items.map((item, idx) => (
                      <li
                        key={`${order.id}-${idx}`}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="flex items-center gap-2 min-w-0 text-[#35232A]">
                          <span
                            className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: item.swatchHex }}
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {item.quantity} × {item.name}
                            <span className="text-[#705660]"> ({item.swatchName})</span>
                          </span>
                        </span>
                        <span className="tabular-nums text-[#35232A] shrink-0">
                          {formatMoney(item.unitPriceXof * item.quantity, 'XOF')}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex justify-between text-xs text-[#705660] tabular-nums">
                    <span>Sous-total · Livraison</span>
                    <span>
                      {formatMoney(order.subtotalXof, 'XOF')} ·{' '}
                      {order.shippingFeeXof === 0
                        ? 'Offerte'
                        : formatMoney(order.shippingFeeXof, 'XOF')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyRecap(order)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#705660] hover:text-[#35232A] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copier le récapitulatif
                    </button>
                    <label className="flex items-center gap-2 text-xs text-[#705660]">
                      <span>Statut</span>
                      <select
                        aria-label={`Statut de la commande ${order.id}`}
                        value={order.status}
                        disabled={updatingId === order.id}
                        onChange={(e) => void handleStatusChange(order, e.target.value)}
                        className="px-3 py-2 bg-[#FBE9EF] border border-[#E2BCC9] rounded-sm text-xs font-medium text-[#35232A] cursor-pointer disabled:opacity-60"
                      >
                        {ORDER_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
