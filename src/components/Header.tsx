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
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3">
      <div
        className={`mx-auto transition-all duration-300 ${
          scrolled
            ? 'max-w-[1120px] rounded-full bg-[#FDF8F9]/45 backdrop-blur-2xl backdrop-saturate-150 border border-white/60 shadow-[0_8px_32px_rgba(53,35,42,0.10)] ring-1 ring-[#E8D5DB]/35'
            : 'max-w-[1200px] rounded-none bg-transparent border border-transparent shadow-none'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-6 transition-all duration-300 ${
            scrolled ? 'h-14 px-4 sm:px-6' : 'h-16 px-2 sm:px-3'
          }`}
        >
          <a
            href="#accueil"
            className="font-display text-xl sm:text-[22px] font-medium tracking-tight text-[#35232A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 rounded-full"
          >
            Theaelisahouse
          </a>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#705660]"
          >
            <a href="#boutique" className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0">Boutique</a>
            <a href="#savoir-faire" className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0">Savoir-faire</a>
            <a href="#sur-mesure" className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0">Sur mesure</a>
            <button type="button" onClick={onOpenOrders} className="hover:text-[#35232A] hover:underline underline-offset-8 decoration-[#9F3E60]/60 transition-tactile whitespace-nowrap shrink-0 cursor-pointer">Commandes</button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Panier ({cartCount})</span>
              <span className="sm:hidden">{cartCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav"
              className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#35232A] hover:bg-[#F6ECEF] btn-lisse transition-tactile cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-nav"
            aria-label="Navigation mobile"
            className={`md:hidden animate-fade-up px-5 py-4 flex flex-col gap-1 ${scrolled ? 'border-t border-[#E8D5DB]/80' : 'mt-2 rounded-3xl border border-[#E8D5DB] bg-[#FDF8F9]/95 backdrop-blur-xl shadow-lg'}`}
          >
            <a href="#boutique" onClick={handleNavClick} className="py-3 text-base font-medium text-[#35232A] border-b border-[#E8D5DB]/70">Boutique</a>
            <a href="#savoir-faire" onClick={handleNavClick} className="py-3 text-base font-medium text-[#35232A] border-b border-[#E8D5DB]/70">Savoir-faire</a>
            <a href="#sur-mesure" onClick={handleNavClick} className="py-3 text-base font-medium text-[#35232A] border-b border-[#E8D5DB]/70">Sur mesure</a>
            <button type="button" onClick={() => { handleNavClick(); onOpenOrders(); }} className="py-3 text-left text-base font-medium text-[#35232A] cursor-pointer">Commandes &amp; Favoris</button>
          </nav>
        )}
      </div>
    </header>
  );
}
