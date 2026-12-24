import { ArrowRight, ClipboardList, Package, Plus, Sparkles, TrendingUp } from 'lucide-react';
import { CurrencyCode, CustomRequest, OrderRecord, Product } from '../../types/store';
import { formatMoney } from '../../data/products';
import {
  AdminTab,
  formatDateTime,
  getStatusTone,
  ORDER_STATUS_OPTIONS,
  STATUS_TONE_CLASSES,
} from './adminUtils';

interface AdminOverviewProps {
  products: Product[];
  isCatalogSeeded: boolean;
  orders: OrderRecord[];
  customRequests: CustomRequest[];
  currency: CurrencyCode;
  onNavigate: (tab: AdminTab) => void;
  onAddProduct: () => void;
}

export function AdminOverview({
  products,
  isCatalogSeeded,
  orders,
  customRequests,
  currency,
  onNavigate,
  onAddProduct,
}: AdminOverviewProps) {
  const activeOrders = orders.filter((order) => order.status !== 'Annulée');
  const revenueXof = activeOrders.reduce((sum, order) => sum + order.totalXof, 0);
  const averageBasketXof = activeOrders.length
    ? Math.round(revenueXof / activeOrders.length)
    : 0;
  const pendingQuotes = customRequests.filter((req) => req.status.startsWith('Reçue'));
  const publishedCount = isCatalogSeeded ? products.length : 0;

  const statusBreakdown = ORDER_STATUS_OPTIONS.map((status) => ({
    status,
    count: orders.filter((order) => order.status === status).length,
  })).filter((entry) => entry.count > 0);

  type Activity = {
    id: string;
    createdAt: string;
    label: string;
    meta: string;
    status: string;
    amountXof?: number;
    tab: AdminTab;
    tone: ReturnType<typeof getStatusTone>;
  };

  const recentActivity: Activity[] = [
    ...orders.map<Activity>((order) => ({
      id: order.id,
      createdAt: order.createdAt,
      label: `Commande ${order.id}`,
      meta: order.shipping.fullName,
      status: order.status,
      amountXof: order.totalXof,
      tab: 'orders',
      tone: getStatusTone(order.status),
    })),
    ...customRequests.map<Activity>((req) => ({
      id: req.id,
      createdAt: req.createdAt,
      label: `Devis ${req.id}`,
      meta: `${req.fullName} · ${req.creationType}`,
      status: req.status,
      tab: 'custom',
      tone: getStatusTone(req.status),
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const stats = [
    {
      label: 'Chiffre d’affaires',
      value: formatMoney(revenueXof, currency),
      hint: `${activeOrders.length} commande${activeOrders.length > 1 ? 's' : ''} active${activeOrders.length > 1 ? 's' : ''}`,
      icon: TrendingUp,
    },
    {
      label: 'Commandes reçues',
      value: String(orders.length),
      hint: `${orders.filter((o) => o.status.startsWith('Confirmée')).length} à préparer`,
      icon: ClipboardList,
    },
    {
      label: 'Devis en attente',
      value: String(pendingQuotes.length),
      hint: `${customRequests.length} demande${customRequests.length > 1 ? 's' : ''} au total`,
      icon: Sparkles,
    },
    {
      label: 'Créations en ligne',
      value: String(publishedCount),
      hint: `Panier moyen ${formatMoney(averageBasketXof, currency)}`,
      icon: Package,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="p-5 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#705660]">{stat.label}</p>
                <span className="inline-flex items-center justify-center w-8 h-8 bg-[#FBE9EF] text-[#9F3E60] rounded-sm">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="font-display text-[28px] leading-none text-[#35232A] tabular-nums">
                {stat.value}
              </p>
              <p className="text-xs text-[#705660] tabular-nums">{stat.hint}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <section className="lg:col-span-3 p-6 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl text-[#35232A]">Activité récente</h3>
              <p className="text-xs text-[#705660] mt-0.5">
                Dernières commandes et demandes sur mesure
              </p>
            </div>
          </div>

          {recentActivity.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#35232A]">Aucune activité pour le moment</p>
              <p className="text-xs text-[#705660]">
                Les commandes et devis apparaîtront ici dès leur réception.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8D5DB]">
              {recentActivity.map((item) => (
                <li key={`${item.tab}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.tab)}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#FDF8F9] transition-tactile cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#35232A] tabular-nums truncate">
                          {item.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-medium rounded-sm border ${STATUS_TONE_CLASSES[item.tone]}`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#705660] mt-1 truncate">
                        {item.meta} · {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {item.amountXof !== undefined && (
                        <span className="text-sm font-medium text-[#35232A] tabular-nums">
                          {formatMoney(item.amountXof, currency)}
                        </span>
                      )}
                      <ArrowRight className="w-4 h-4 text-[#9F3E60]" aria-hidden="true" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="lg:col-span-2 space-y-6">
          <section className="p-6 bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-4">
            <h3 className="font-display text-xl text-[#35232A]">Suivi des commandes</h3>
            {statusBreakdown.length === 0 ? (
              <p className="text-xs text-[#705660]">Aucune commande enregistrée.</p>
            ) : (
              <div className="space-y-3">
                {statusBreakdown.map((entry) => {
                  const percent = orders.length
                    ? Math.round((entry.count / orders.length) * 100)
                    : 0;
                  return (
                    <div key={entry.status} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#35232A] truncate">{entry.status}</span>
                        <span className="text-[#705660] tabular-nums shrink-0">
                          {entry.count} ({percent} %)
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#F6ECEF] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#9F3E60] rounded-full"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="p-6 bg-[#9F3E60] text-[#FDF8F9] rounded-sm space-y-4">
            <h3 className="font-display text-xl">Actions rapides</h3>
            <p className="text-xs leading-relaxed text-[#FDF8F9]/85">
              Publiez une nouvelle pièce, ajustez le catalogue ou traitez les demandes
              en attente. Toutes les modifications sont synchronisées en direct.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={onAddProduct}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] bg-[#FDF8F9] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#FBE9EF] transition-tactile cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Publier une création
              </button>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] border border-[#FDF8F9]/45 text-[#FDF8F9] text-xs font-medium rounded-sm hover:bg-[#FDF8F9]/10 transition-tactile cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
                Traiter les commandes ({orders.length})
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
