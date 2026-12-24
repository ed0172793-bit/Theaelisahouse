import { CurrencyCode, CurrencyConfig, Product, ProductCategory } from '../types/store';

export const HERO_IMAGE = {
  src: '/src/assets/images/hero_crochet_atelier_1797620948330.jpg',
  alt: 'Table d’atelier claire avec un cabas écru crocheté main, un plaid en laine mérinos, des crochets en bois et des écheveaux de fil naturel.',
};

export const FREE_SHIPPING_THRESHOLD_XOF = 55000;
export const STANDARD_SHIPPING_FEE_XOF = 4000;

export const CURRENCIES: CurrencyConfig[] = [
  { code: 'XOF', label: 'FCFA (XOF)', shortLabel: 'FCFA', rateFromXof: 1 },
  { code: 'EUR', label: 'Euro (€)', shortLabel: 'EUR €', rateFromXof: 1 / 655.957 },
  { code: 'USD', label: 'Dollar US ($)', shortLabel: 'USD $', rateFromXof: 1 / 605 },
  { code: 'CAD', label: 'Dollar CA ($)', shortLabel: 'CAD $', rateFromXof: 1 / 445 },
];

export const CATEGORIES: Array<'Tout' | ProductCategory> = [
  'Tout',
  'Sacs & Cabas',
  'Vêtements',
  'Décoration',
  'Accessoires',
];

export const PRODUCTS: Product[] = [
  {
    id: 'cabas-lin-granny',
    name: 'Cabas Jardin de Lin',
    category: 'Sacs & Cabas',
    priceXof: 49000,
    availabilityLabel: 'En stock',
    craftHours: 9,
    shortDescription: 'Grand cabas structuré en lin et coton peigné, anses larges renforcées.',
    description:
      'Crocheté à la main au point ajouré géométrique avec une double anse tissée serrée pour garder sa jolie tenue au quotidien. Parfait pour le marché, vos carnets ou une journée en ville.',
    composition: '60 % lin, 40 % coton biologique peigné',
    dimensions: '38 cm × 34 cm × 12 cm · Anses 28 cm',
    care: 'Lavage doux à la main à 30 °C. Séchage à plat à l’abri du soleil direct.',
    stitchName: 'Carrés géométriques & maille serrée',
    image: '/src/assets/images/prod_sac_cabas_lin_1797620950355.jpg',
    imageAlt: 'Cabas en lin et coton écru crocheté à la main avec anses larges sur pierre claire.',
    featuredRank: 1,
    swatches: [
      { id: 'ecru', name: 'Crème vanille', hex: '#EDE6DB', inStock: true },
      { id: 'rose-poudre', name: 'Rose poudré', hex: '#DFBAC4', inStock: true },
      { id: 'bois-rose', name: 'Bois de rose', hex: '#9F3E60', inStock: true },
    ],
  },
  {
    id: 'cardigan-merinos-col',
    name: 'Cardigan Atelier Ajouré',
    category: 'Vêtements',
    priceXof: 98000,
    availabilityLabel: 'Petite série',
    craftHours: 18,
    shortDescription: 'Gilet en laine mérinos extra-fine au col structuré et boutons délicats.',
    description:
      'Une maille aérienne et lumineuse qui se porte aussi bien sur un caraco en coton que sur une robe fluide. Chaque pièce est numérotée à la main par notre atelier.',
    composition: '100 % laine mérinos extra-fine toute douce',
    dimensions: 'Coupe droite légèrement ample · Tailles S à L (précisez en note)',
    care: 'Aération naturelle entre deux ports. Lavage à la main à froid avec lessive laine.',
    stitchName: 'Point filet double bride',
    image: '/src/assets/images/prod_cardigan_merinos_1797620951549.jpg',
    imageAlt: 'Cardigan ivoire en laine mérinos crocheté à la main, plié avec boutons en corne.',
    featuredRank: 2,
    swatches: [
      { id: 'ivoire', name: 'Ivoire nacré', hex: '#F3EEE6', inStock: true },
      { id: 'petale', name: 'Pétale doux', hex: '#E9CCD4', inStock: true },
      { id: 'lilas', name: 'Lilas pâle', hex: '#CEC3D8', inStock: false },
    ],
  },
  {
    id: 'plaid-coton-relief',
    name: 'Plaid Écorce de Coton',
    category: 'Décoration',
    priceXof: 89000,
    availabilityLabel: 'En stock',
    craftHours: 22,
    shortDescription: 'Grand plaid épais en coton bio texturé avec franges nouées à la main.',
    description:
      'Pensé pour réchauffer et adoucir un canapé ou le bout d’un lit toute l’année, ce plaid généreux marie texture cosy et finitions frangées réalisées fil par fil.',
    composition: '100 % coton biologique peigné, fil torsadé épais',
    dimensions: '140 cm × 190 cm (franges incluses)',
    care: 'Cycle délicat 30 °C en filet de lavage. Séchage à plat recommandé.',
    stitchName: 'Brides en relief & franges nouées',
    image: '/src/assets/images/prod_plaid_ecru_1797620951284.jpg',
    imageAlt: 'Plaid épais en coton bio écru crocheté main avec franges, plié sur pierre pâle.',
    featuredRank: 3,
    swatches: [
      { id: 'craie', name: 'Écru perle', hex: '#EEE8DE', inStock: true },
      { id: 'blush', name: 'Blush poudré', hex: '#E2C4CC', inStock: true },
      { id: 'champagne', name: 'Champagne', hex: '#D3C3AE', inStock: true },
    ],
  },
  {
    id: 'chapeau-raphia-ruban',
    name: 'Chapeau Soleil de Raphia',
    category: 'Accessoires',
    priceXof: 42000,
    availabilityLabel: 'En stock',
    craftHours: 7,
    shortDescription: 'Chapeau souple en raphia naturel tressé en spirale avec ruban délicat.',
    description:
      'Léger, respirant et facile à glisser dans un sac de voyage sans perdre sa courbe. Le bord de 9 cm protège avec élégance et son ruban de coton se noue librement.',
    composition: '100 % raphia naturel de Madagascar, ruban coton sergé',
    dimensions: 'Tour de tête 56–58 cm · Bord 9 cm',
    care: 'Éviter l’immersion. Nettoyer délicatement avec un chiffon sec ou légèrement humide.',
    stitchName: 'Spirale serrée continue',
    image: '/src/assets/images/prod_chapeau_raphia_1797620950963.jpg',
    imageAlt: 'Chapeau d’été en raphia naturel crocheté main avec ruban en coton.',
    featuredRank: 4,
    swatches: [
      { id: 'naturel-ruban', name: 'Raphia / ruban forêt', hex: '#D8C29D', inStock: true },
      { id: 'naturel-rose', name: 'Raphia / ruban framboise', hex: '#9F3E60', inStock: true },
    ],
  },
  {
    id: 'pochette-fermoir-chene',
    name: 'Pochette Atelier & Chêne',
    category: 'Sacs & Cabas',
    priceXof: 36000,
    availabilityLabel: 'En stock',
    craftHours: 6,
    shortDescription: 'Pochette chic en coton mat crocheté serré, fermoir sculpté en bois.',
    description:
      'Façonnée autour d’une armature en chêne massif huilé à la cire naturelle, cette pochette accueille téléphone, gloss, cartes et clés pour vos sorties de jour comme de soirée.',
    composition: '100 % cordon de coton mat recyclé · Chêne massif huilé',
    dimensions: '22 cm × 15 cm × 7 cm',
    care: 'Dépoussiérer au chiffon doux. Nourrir le bois une fois par an avec une goutte d’huile.',
    stitchName: 'Point grain serré',
    image: '/src/assets/images/prod_pochette_moss_1797620951252.jpg',
    imageAlt: 'Pochette en coton vert mousse crochetée main avec fermoir en chêne sculpté.',
    featuredRank: 5,
    swatches: [
      { id: 'mousse', name: 'Vert mousse', hex: '#2F483E', inStock: true },
      { id: 'rose-velours', name: 'Rose velours', hex: '#9F3E60', inStock: true },
      { id: 'creme', name: 'Crème nacrée', hex: '#EFE9E1', inStock: true },
    ],
  },
];

export const CRAFTSMANSHIP_STEPS = [
  {
    number: '01.',
    title: 'Fils doux et soigneusement choisis',
    body: 'Nous sélectionnons du coton peigné, du raphia naturel et des laines douces au toucher pour que chaque création reste belle saison après saison.',
  },
  {
    number: '02.',
    title: 'Chaque maille travaillée à la main',
    body: 'Aucune machine ne remplace la délicatesse du crochet artisanal. Chaque pièce demande entre 6 et 22 heures de confection patiente chez Theaelisahouse.',
  },
  {
    number: '03.',
    title: 'Petites séries et finitions soignées',
    body: 'Nos modèles sont produits en quantités limitées, emballés dans du papier de soie parfumé légèrement et accompagnés d’un soin de reprise offert.',
  },
];

export const YARN_LIBRARY = [
  {
    id: 'cotton',
    stitchType: 'single' as const,
    name: 'Coton peigné doux',
    origin: 'Fibre respirante · Teintures délicates',
    note: 'Tenue franche et finition satinée mate pour les cabas et pochettes chic.',
    swatchHex: '#9F3E60',
  },
  {
    id: 'merino',
    stitchType: 'mesh' as const,
    name: 'Mérinos extra-fin',
    origin: 'Maille légère · Confort absolu',
    note: 'Un toucher nuage qui ne gratte pas, pensé pour les gilets et étoles.',
    swatchHex: '#EBCFD7',
  },
  {
    id: 'raffia',
    stitchType: 'shell' as const,
    name: 'Raphia naturel',
    origin: 'Madagascar · Tressage manuel',
    note: 'Souple, léger et lumineux pour accompagner toutes vos escapades ensoleillées.',
    swatchHex: '#D8C29D',
  },
];

export const CLIENT_TESTIMONIAL = {
  quote:
    '« Mon cabas et ma pochette sont arrivés magnifiquement emballés dans du papier de soie rose pâle. Les finitions sont impeccables et tout le monde me demande où je les ai trouvés. »',
  author: 'Aïcha Koné',
  context: 'Cliente à Dakar · Commande #AH-1042',
};

export function getCurrencyConfig(code: CurrencyCode): CurrencyConfig {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}

export function formatMoney(
  amountXof: number,
  currencyCode: CurrencyCode = 'XOF'
): string {
  if (currencyCode === 'XOF') {
    const rounded = Math.round(amountXof / 50) * 50;
    const formatted = new Intl.NumberFormat('fr-FR', {
      maximumFractionDigits: 0,
    }).format(rounded);
    return `${formatted} FCFA`;
  }

  const config = getCurrencyConfig(currencyCode);
  const converted = amountXof * config.rateFromXof;

  if (currencyCode === 'EUR') {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 2,
    }).format(converted);
  }

  if (currencyCode === 'USD') {
    return `${new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(converted)} $`;
  }

  return `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(converted)} $ CA`;
}

export function getCustomBudgetOptions(currencyCode: CurrencyCode): string[] {
  const ranges: Array<[number, number | null]> = [
    [25000, 45000],
    [45000, 80000],
    [80000, 140000],
    [140000, null],
  ];

  return ranges.map(([min, max]) =>
    max === null
      ? `Plus de ${formatMoney(min, currencyCode)}`
      : `${formatMoney(min, currencyCode)} – ${formatMoney(max, currencyCode)}`
  );
}

export function formatShortDate(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}
