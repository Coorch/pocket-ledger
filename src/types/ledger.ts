export type TransactionType = 'expense' | 'income';

export interface Transaction {
  id: string;
  type: TransactionType;
  amountCents: number;
  categoryId: string;
  date: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  deviceId: string;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
  hidden: boolean;
  sortOrder: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SyncPayload {
  schemaVersion: 1;
  exportedAt: string;
  deviceId: string;
  transactions: Transaction[];
  categories: Category[];
}

export interface SyncSettings {
  mode: 'none' | 'github-gist' | 'lan-server';
  githubToken: string;
  gistId: string;
  lanServerUrl: string;
  lanSecret: string;
  lastSyncedAt: string | null;
  lastSyncSummary: string | null;
}

export interface MergeStats {
  txAdded: number;
  txUpdated: number;
  txSkipped: number;
  catAdded: number;
  catUpdated: number;
  catSkipped: number;
}
