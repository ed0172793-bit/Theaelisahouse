import { useEffect, useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  onOpenOrders: () => void;
}

export function Header({ cartCount, onOpenCart, onOpenOrders }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? 'bg-[#FDF8F9]/90 backdrop-blur-xl border-[#E8D5DB] shadow-[0_6px_24px_rgba(53,35,42,0.06)]'
          : 'bg-[#FDF8F9]/75 backdrop-blur-sm border-[#E8D5DB]/70'
      }`}
    >
      <div
        className={`max-w-[1200px] mx-auto px-5 sm:px-8 flex items-center justify-between gap-8 transition-all duration-300 ${
          scrolled ? 'h-14' : 'h-16'
        }`}
      >
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#accueil"
          className="font-display text-xl sm:text-[22px] font-medium tracking-tight text-[#35232A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm"
        >
          Theaelisahouse
        </a>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#705660]"
        >
          <a
            href="#boutique"
            className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0"
          >
            Boutique
          </a>
          <a
            href="#savoir-faire"
            className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0"
          >
            Savoir-faire
          </a>
          <a
            href="#sur-mesure"
            className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0"
          >
            Sur mesure
          </a>
          <button
            type="button"
            onClick={onOpenOrders}
            className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0 cursor-pointer"
          >
            Commandes
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium rounded-sm hover:bg-[#82314D] transition-tactile whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Panier ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav"
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#35232A] hover:bg-[#F6ECEF] rounded-sm transition-tactile cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Navigation mobile"
          className="md:hidden animate-fade-up border-t border-[#E8D5DB] bg-[#FDF8F9] px-5 py-4 flex flex-col gap-1"
        >
          <a
            href="#boutique"
            onClick={handleNavClick}
            className="py-3 text-base font-medium text-[#35232A] border-b border-[#E8D5DB]/70"
          >
            Boutique
          </a>
          <a
            href="#savoir-faire"
            onClick={handleNavClick}
            className="py-3 text-base font-medium text-[#35232A] border-b border-[#E8D5DB]/70"
          >
            Savoir-faire
          </a>
          <a
            href="#sur-mesure"
            onClick={handleNavClick}
            className="py-3 text-base font-medium text-[#35232A] border-b border-[#E8D5DB]/70"
          >
            Sur mesure
          </a>
          <button
            type="button"
            onClick={() => {
              handleNavClick();
              onOpenOrders();
            }}
            className="py-3 text-left text-base font-medium text-[#35232A] cursor-pointer"
          >
            Commandes &amp; Favoris
          </button>
        </nav>
      )}
    </header>
  );
}
