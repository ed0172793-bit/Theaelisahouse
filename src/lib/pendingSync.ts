import { CustomRequest, OrderRecord } from '../types/store';
import {
  createCustomRequestInFirestore,
  createOrderInFirestore,
} from './firebase';
import {
  parseCustomRequests,
  parseOrders,
  saveJson,
} from './localStore';

export type PendingSubmission =
  | { kind: 'order'; record: OrderRecord }
  | { kind: 'custom'; record: CustomRequest };

const PENDING_KEY = 'aelisa_house_pending_sync_v1';
const MAX_PENDING = 20;

/** File d'attente locale des envois non confirmés par Firestore, pour ne jamais perdre une commande. */
export function readPendingSubmissions(): PendingSubmission[] {
  let parsed: unknown = null;
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return parsed.flatMap((item): PendingSubmission[] => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const entry = item as { kind?: unknown; record?: unknown };
    if (entry.kind === 'order') {
      const [order] = parseOrders([entry.record]);
      return order ? [{ kind: 'order', record: order }] : [];
    }
    if (entry.kind === 'custom') {
      const [request] = parseCustomRequests([entry.record]);
      return request ? [{ kind: 'custom', record: request }] : [];
    }
    return [];
  }).slice(-MAX_PENDING);
}

export function enqueuePendingSubmission(item: PendingSubmission): void {
  const current = readPendingSubmissions().filter(
    (existing) =>
      !(existing.kind === item.kind && existing.record.id === item.record.id)
  );
  saveJson(PENDING_KEY, [...current, item].slice(-MAX_PENDING));
}

/** Tente d'envoyer la file d'attente dans l'ordre ; s'arrête au premier échec pour préserver l'ordre. */
export async function flushPendingSubmissions(): Promise<PendingSubmission[]> {
  const pending = readPendingSubmissions();
  const synced: PendingSubmission[] = [];

  for (const item of pending) {
    try {
      if (item.kind === 'order') {
        await createOrderInFirestore(item.record);
      } else {
        await createCustomRequestInFirestore(item.record);
      }
      synced.push(item);
    } catch {
      break;
    }
  }

  if (synced.length > 0) {
    const syncedKeys = new Set(
      synced.map((item) => `${item.kind}:${item.record.id}`)
    );
    saveJson(
      PENDING_KEY,
      pending.filter((item) => !syncedKeys.has(`${item.kind}:${item.record.id}`))
    );
  }
  return synced;
}
