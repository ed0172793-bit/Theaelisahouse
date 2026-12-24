const CRAFT_LABELS = [
  '100 % crochet main',
  'Coton peigné & mérinos',
  'Petites séries',
  'Coloris sur mesure',
  'Cabas & accessoires',
  'Livraison locale & internationale',
  'Cadeaux faits avec douceur',
  'Teintes douces & lumineuses',
];

/** Bandeau défilant en continu, mis en pause au survol (contenu dupliqué pour une boucle sans coupure). */
export function CategoryMarquee() {
  return (
    <section
      aria-label="L’univers Theaelisahouse"
      className="overflow-hidden border-y border-[#E8D5DB] bg-[#FFFFFF] py-5"
    >
      <div className="flex w-max animate-marquee [animation-play-state:running] hover:[animation-play-state:paused]">
        {[0, 1].map((copy) => (
          <div
            key={copy}
            className={`flex shrink-0 gap-3 pr-3 ${copy === 1 ? 'pointer-events-none' : ''}`}
            aria-hidden={copy === 1}
          >
            {CRAFT_LABELS.map((label) => (
              <span
                key={`${copy}-${label}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-[#E8D5DB] bg-[#FDF8F9] px-4 py-2 text-sm font-medium text-[#705660] transition-colors duration-300 hover:border-[#E2BCC9] hover:bg-[#FBE9EF] hover:text-[#9F3E60]"
              >
                {label}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
