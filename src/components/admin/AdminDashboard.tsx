import { useEffect, useState } from 'react';
import {
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import { CurrencyCode, CustomRequest, OrderRecord, Product } from '../../types/store';
import { AdminCatalog } from './AdminCatalog';
import { AdminCustom } from './AdminCustom';
import { AdminOrders } from './AdminOrders';
import { AdminOverview } from './AdminOverview';
import { AdminFeedback, AdminTab } from './adminUtils';

interface AdminDashboardProps {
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
  onUpdateCustomQuote: (requestId: string, quote: { status: string; quoteAmountXof: number; quoteNote: string }) => Promise<void>;
  budgetOptions: string[];
  onSaveBudgetOptions: (options: string[]) => Promise<void>;
}

const NAV_ITEMS: Array<{
  id: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
  description: string;
}> = [
  {
    id: 'overview',
    label: 'Tableau de bord',
    icon: LayoutDashboard,
    description: 'Vue d’ensemble de la boutique',
  },
  {
    id: 'catalog',
    label: 'Catalogue',
    icon: Package,
    description: 'Créations, prix et disponibilités',
  },
  {
    id: 'orders',
    label: 'Commandes',
    icon: ClipboardList,
    description: 'Suivi et préparation des commandes',
  },
  {
    id: 'custom',
    label: 'Devis sur mesure',
    icon: Sparkles,
    description: 'Demandes personnalisées',
  },
];

export function AdminDashboard({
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
  onUpdateCustomQuote,
  budgetOptions,
  onSaveBudgetOptions,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [startInForm, setStartInForm] = useState(false);
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.scrollTo({ top: 0 });
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const activeNav = NAV_ITEMS.find((item) => item.id === tab) ?? NAV_ITEMS[0];

  const counts: Record<AdminTab, number | null> = {
    overview: null,
    catalog: isCatalogSeeded ? products.length : 0,
    orders: adminOrders.length,
    custom: adminCustomRequests.length,
  };

  const goToNewProduct = () => {
    setStartInForm(true);
    setTab('catalog');
  };

  return (
    <div className="animate-fade-up fixed inset-0 z-50 bg-[#FDF8F9] text-[#35232A] flex flex-col overflow-hidden">
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Sidebar (desktop) */}
        <aside className="hidden lg:flex w-[264px] shrink-0 flex-col bg-[#35232A] text-[#FDF8F9]">
          <div className="px-6 py-6 border-b border-[#FDF8F9]/10">
            <p className="font-display text-xl tracking-tight">Theaelisahouse</p>
            <p className="text-[11px] text-[#FBE9EF]/65 mt-1 uppercase tracking-[0.14em]">
              Espace administration
            </p>
          </div>

          <nav aria-label="Navigation administration" className="p-3 space-y-1 flex-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setStartInForm(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 btn-lisse text-left transition-tactile cursor-pointer ${
                    isActive
                      ? 'bg-[#9F3E60] text-[#FDF8F9]'
                      : 'text-[#FBE9EF]/75 hover:bg-[#FDF8F9]/10 hover:text-[#FDF8F9]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1 text-sm font-medium">{item.label}</span>
                  {counts[item.id] !== null && (
                    <span className="text-[11px] tabular-nums opacity-80">
                      {counts[item.id]}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#FDF8F9]/10 space-y-3">
            <div className="flex items-center gap-2 text-[11px] text-[#FBE9EF]/70">
              <Radio className="w-3.5 h-3.5 text-[#E7B7C6]" aria-hidden="true" />
              <span>Synchronisation temps réel active</span>
            </div>
            {ownerEmail && (
              <p className="text-[11px] text-[#FBE9EF]/55 truncate" title={ownerEmail}>
                {ownerEmail}
              </p>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[40px] bg-[#FDF8F9] text-[#35232A] text-xs font-medium btn-lisse hover:bg-[#FBE9EF] transition-tactile cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Voir la boutique
              </button>
              <button
                type="button"
                onClick={onLock}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[40px] border border-[#FDF8F9]/25 text-[#FBE9EF] text-xs font-medium btn-lisse hover:bg-[#FDF8F9]/10 transition-tactile cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Déconnexion
              </button>
            </div>
          </div>
        </aside>

        {/* Main column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Mobile top bar */}
          <div className="lg:hidden bg-[#35232A] text-[#FDF8F9] px-5 py-4 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <p className="font-display text-lg">Theaelisahouse</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#FBE9EF]/65">
                Administration
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Retour à la boutique"
              className="inline-flex items-center justify-center w-10 h-10 btn-lisse hover:bg-[#FDF8F9]/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Mobile tabs */}
          <div className="lg:hidden px-4 py-2 bg-[#F6ECEF] border-b border-[#E8D5DB] flex gap-1 overflow-x-auto shrink-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setStartInForm(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium btn-lisse whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#9F3E60] text-[#FDF8F9]'
                      : 'text-[#705660] hover:text-[#35232A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                  {counts[item.id] !== null && (
                    <span className="tabular-nums opacity-80">({counts[item.id]})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Desktop header */}
          <div className="hidden lg:flex px-8 py-5 border-b border-[#E8D5DB] bg-[#FDF8F9] items-center justify-between gap-4 shrink-0">
            <div>
              <h1 className="font-display text-[28px] leading-tight text-[#35232A]">
                {activeNav.label}
              </h1>
              <p className="text-xs text-[#705660] mt-0.5">{activeNav.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#35232A] text-xs font-medium btn-lisse hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Voir la boutique
              </button>
              <button
                type="button"
                onClick={onLock}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#705660] text-xs font-medium btn-lisse hover:text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Déconnexion
              </button>
            </div>
          </div>

          {/* Scrollable content */}
          <main className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 lg:py-8">
            <div className="max-w-[1280px] mx-auto">
              {tab === 'overview' && (
                <AdminOverview
                  products={products}
                  isCatalogSeeded={isCatalogSeeded}
                  orders={adminOrders}
                  customRequests={adminCustomRequests}
                  currency={currency}
                  onNavigate={setTab}
                  onAddProduct={goToNewProduct}
                />
              )}

              {tab === 'catalog' && (
                <AdminCatalog
                  products={products}
                  isCatalogSeeded={isCatalogSeeded}
                  currency={currency}
                  onNotify={setFeedback}
                  onSaveProduct={onSaveProduct}
                  onDeleteProduct={onDeleteProduct}
                  onSeedDefaults={onSeedDefaults}
                  startInForm={startInForm}
                  onFormOpened={() => setStartInForm(false)}
                />
              )}

              {tab === 'orders' && (
                <AdminOrders
                  orders={adminOrders}
                  currency={currency}
                  onNotify={setFeedback}
                  onUpdateOrderStatus={onUpdateOrderStatus}
                />
              )}

              {tab === 'custom' && (
                <AdminCustom
                  requests={adminCustomRequests}
                  currency={currency}
                  onNotify={setFeedback}
                  onUpdateStatus={onUpdateCustomStatus}
                  onUpdateQuote={onUpdateCustomQuote}
                  budgetOptions={budgetOptions}
                  onSaveBudgetOptions={onSaveBudgetOptions}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Feedback toast */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-toast-in fixed bottom-5 right-5 z-60 flex items-center gap-4 px-4 py-3 rounded-sm shadow-lg text-sm max-w-[360px] ${
            feedback.type === 'error'
              ? 'bg-[#7A271A] text-[#FDF8F9]'
              : 'bg-[#35232A] text-[#FDF8F9]'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fermer la notification"
            className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
