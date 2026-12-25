import Dexie, { type Table } from 'dexie';

export interface Material {
  id: string;
  name: string;
  unit_default: string;
  default_rate_paise: number;
}
export interface Source { id: string; name: string; type: string; address?: string }
export interface Recycler { id: string; name: string; phone?: string; address?: string }

export interface Collection {
  id: string;
  enterprise_id: string;
  collector_id: string;
  source_id: string | null;
  collected_at: string; // ISO, device time (display only)
  device_id: string;
  created_at: string;
  seq?: number; // server seq, set after sync
}
export interface CollectionItem {
  id: string;
  collection_id: string;
  material_id: string;
  weight_grams: number;
}

export interface Sale {
  id: string; enterprise_id: string; recycler_id: string;
  sold_at: string; vehicle_no: string | null; note: string; seq?: number;
}
export interface SaleItem {
  id: string; sale_id: string; material_id: string;
  weight_grams: number; rate_paise_per_kg: number;
}
export interface Payment {
  id: string; enterprise_id: string; recycler_id: string; sale_id: string | null;
  amount_paise: number; paid_at: string; mode: string; reference: string; seq?: number;
}
export interface Correction {
  id: string; enterprise_id: string; target_table: string; target_id: string;
  reason: string; created_by: string; created_at: string; seq?: number;
}

export interface OutboxItem {
  seq?: number;      // local auto-increment, defines send order
  op_id: string;     // sent to the server
  type: string;      // e.g. "collection.create"
  payload: unknown;
  created_at: string;
}
export interface Meta { key: string; value: unknown }

export interface RejectedOp {
  op_id: string;
  type: string;
  payload: unknown;
  reason: string;
  rejected_at: string;
}

class PunarDB extends Dexie {
  materials!: Table<Material, string>;
  sources!: Table<Source, string>;
  recyclers!: Table<Recycler, string>;
  collections!: Table<Collection, string>;
  collection_items!: Table<CollectionItem, string>;
  sales!: Table<Sale, string>;
  sale_items!: Table<SaleItem, string>;
  payments!: Table<Payment, string>;
  corrections!: Table<Correction, string>;
  outbox!: Table<OutboxItem, number>;
  meta!: Table<Meta, string>;
  rejected_ops!: Table<RejectedOp, string>;

  constructor() {
    super('punarledger');
    this.version(1).stores({
      materials: 'id, name',
      sources: 'id, name',
      recyclers: 'id, name',
      collections: 'id, collected_at, collector_id',
      collection_items: 'id, collection_id, material_id',
      sales: 'id, recycler_id, sold_at',
      sale_items: 'id, sale_id, material_id',
      payments: 'id, recycler_id, sale_id, paid_at',
      corrections: 'id, target_id',
      outbox: '++seq, op_id',
      meta: 'key',
    });
    this.version(2).stores({
      rejected_ops: 'op_id, rejected_at',
    });
  }
}

export const db = new PunarDB();