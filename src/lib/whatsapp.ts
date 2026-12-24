export const WHATSAPP_NUMBER = '221709317532';
export const WHATSAPP_NUMBER_DISPLAY = '+221 70 931 75 32';

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function openWhatsApp(message: string): void {
  window.open(buildWhatsAppUrl(message), '_blank', 'noopener,noreferrer');
}
