import type { DemoTransaction, TransactionStatus } from './transactionTypes';

const STORAGE_PREFIX = 'smarttech_demo_tx_v1:';
const MAX_ITEMS_PER_DEMO = 25;

function getStorageKey(demoSlug: string): string {
  return `${STORAGE_PREFIX}${demoSlug}`;
}

export function loadDemoTransactions(demoSlug: string): DemoTransaction[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(demoSlug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DemoTransaction[]) : [];
  } catch {
    return [];
  }
}

export function saveDemoTransaction(tx: DemoTransaction): DemoTransaction[] {
  if (typeof window === 'undefined' || !window.localStorage) return [tx];
  try {
    const existing = loadDemoTransactions(tx.demoSlug).filter((item) => item.id !== tx.id);
    const updated = [tx, ...existing].slice(0, MAX_ITEMS_PER_DEMO);
    window.localStorage.setItem(getStorageKey(tx.demoSlug), JSON.stringify(updated));
    return updated;
  } catch {
    return [tx];
  }
}

export function updateDemoTransactionStatus(
  demoSlug: string,
  txId: string,
  status: TransactionStatus,
  extra?: Partial<Pick<DemoTransaction, 'paidAt' | 'transferProofFileName'>>
): DemoTransaction | null {
  const list = loadDemoTransactions(demoSlug);
  let target: DemoTransaction | null = null;
  const next = list.map((tx) => {
    if (tx.id !== txId) return tx;
    target = {
      ...tx,
      status,
      updatedAt: new Date().toISOString(),
      ...(extra || {}),
    };
    return target;
  });
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(getStorageKey(demoSlug), JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }
  return target;
}

export function clearDemoTransactions(demoSlug: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(getStorageKey(demoSlug));
  } catch {
    // ignore
  }
}

export function hasPaidEnrollment(demoSlug: string): boolean {
  return loadDemoTransactions(demoSlug).some((tx) => tx.status === 'paid');
}
