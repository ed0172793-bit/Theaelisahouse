import { CustomRequest, OrderRecord, Product, ProductCategory } from '../../types/store';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Sacs & Cabas',
  'Vêtements',
  'Décoration',
  'Accessoires',
];

export const AVAILABILITY_OPTIONS = [
  'En stock',
  'Petite série',
  'Sur commande',
  'Nouveauté',
  'Épuisé',
];

export const ORDER_STATUS_OPTIONS = [
  'Confirmée · En préparation',
  'En cours de livraison',
  'Livrée',
  'Annulée',
];

export const CUSTOM_STATUS_OPTIONS = [
  'Reçue · Réponse sous 48 h',
  'Devis envoyé',
  'Validée',
  'Clôturée',
];

export type AdminTab = 'overview' | 'catalog' | 'orders' | 'custom';

export interface AdminFeedback {
  type: 'success' | 'error';
  message: string;
}

export function createEmptyDraft(): Product {
  return {
    id: `creation-${Date.now()}`,
    name: '',
    category: 'Sacs & Cabas',
    priceXof: 35000,
    availabilityLabel: 'Nouveauté',
    craftHours: 8,
    shortDescription: '',
    description: '',
    composition: '100 % coton biologique peigné',
    dimensions: '',
    care: 'Lavage doux à la main à 30 °C. Séchage à plat.',
    stitchName: 'Maille serrée',
    image: '',
    imageAlt: '',
    featuredRank: 0,
    swatches: [
      { id: 'creme', name: 'Crème vanille', hex: '#EDE6DB', inStock: true },
      { id: 'rose', name: 'Rose poudré', hex: '#DFBAC4', inStock: true },
    ],
  };
}

/** Resizes and compresses an uploaded photo to fit the 400 000 char Firestore limit. */
export async function compressImageFileForFirestore(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Veuillez choisir un fichier image (JPG, PNG ou WebP).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Cette image dépasse 12 Mo. Choisissez un fichier plus léger.');
  }

  let source: ImageBitmap | HTMLImageElement | null = null;
  try {
    if (typeof createImageBitmap === 'function') {
      // Respecte l'orientation EXIF des photos prises au téléphone.
      source = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      } as ImageBitmapOptions);
    } else {
      source = await new Promise<HTMLImageElement>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Format d’image non pris en charge.'));
          img.onload = () => resolve(img);
          img.src = reader.result as string;
        };
        reader.readAsDataURL(file);
      });
    }

    const maxWidth = 680;
    const scale = source.width > maxWidth ? maxWidth / source.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Compression indisponible.');
    }
    // Fond blanc : évite que la transparence d'un PNG devienne noire en JPEG.
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    if (dataUrl.length > 380000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.55);
    }
    if (dataUrl.length > 390000) {
      throw new Error('Cette image reste trop lourde. Essayez une photo plus petite.');
    }
    return dataUrl;
  } finally {
    if (source && 'close' in source) source.close();
  }
}

export function formatDateTime(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function downloadFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Certains navigateurs annulent le téléchargement si l'URL est révoquée trop tôt.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  // Neutralise l'injection de formules dans Excel / Google Sheets.
  const safe = /^[=+\-@\t]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportOrdersCsv(orders: OrderRecord[]): void {
  const headers = [
    'Référence',
    'Date',
    'Statut',
    'Client',
    'Téléphone',
    'E-mail',
    'Ville',
    'Adresse',
    'Code postal',
    'Notes',
    'Paiement',
    'Articles',
    'Sous-total FCFA',
    'Livraison FCFA',
    'Total FCFA',
  ];

  const rows = orders.map((order) => [
    order.id,
    formatDateTime(order.createdAt),
    order.status,
    order.shipping.fullName,
    order.shipping.phone,
    order.shipping.email,
    order.shipping.city,
    order.shipping.address,
    order.shipping.postalCode || '',
    order.shipping.notes || '',
    order.paymentMethod === 'cod' ? 'Paiement à la livraison' : 'Virement',
    order.items
      .map((item) => `${item.quantity}× ${item.name} (${item.swatchName})`)
      .join(' | '),
    order.subtotalXof,
    order.shippingFeeXof,
    order.totalXof,
  ]);

  const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n');
  downloadFile('theaelisahouse-commandes.csv', csv, 'text/csv;charset=utf-8');
}

export function exportCustomRequestsCsv(requests: CustomRequest[]): void {
  const headers = [
    'Référence',
    'Date',
    'Statut',
    'Nom',
    'E-mail',
    'Type',
    'Teinte',
    'Budget',
    'Détails',
    'Photo de référence',
  ];

  const rows = requests.map((req) => [
    req.id,
    formatDateTime(req.createdAt),
    req.status,
    req.fullName,
    req.email,
    req.creationType,
    req.preferredColor,
    req.budgetRange,
    req.details,
    req.image && !req.image.startsWith('data:') ? req.image : (req.image ? '[image jointe]' : ''),
  ]);

  const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n');
  downloadFile('theaelisahouse-devis.csv', csv, 'text/csv;charset=utf-8');
}

export function buildMailto(to: string, subject: string, body: string): string {
  // Ne pas encoder « @ » dans l'adresse : certains clients mail ne résolvent pas %40.
  const safeTo = to.replace(/[\s?<>"']/g, '');
  return `mailto:${safeTo}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function getStatusTone(status: string): 'green' | 'amber' | 'rose' | 'neutral' {
  if (status.includes('Livrée') || status === 'Validée') return 'green';
  if (status.includes('En cours') || status.includes('Devis envoyé')) return 'amber';
  if (status.includes('Annulée') || status.includes('Clôturée') || status.includes('Épuisé')) {
    return 'neutral';
  }
  return 'rose';
}

export const STATUS_TONE_CLASSES: Record<ReturnType<typeof getStatusTone>, string> = {
  green: 'bg-[#E7F2E8] text-[#2D5A36] border-[#CBE2CE]',
  amber: 'bg-[#FDF2E2] text-[#87531B] border-[#F0D9B5]',
  rose: 'bg-[#FBE9EF] text-[#9F3E60] border-[#E2BCC9]',
  neutral: 'bg-[#F1ECEE] text-[#705660] border-[#E3D8DC]',
};
