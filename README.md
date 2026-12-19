# PunarLedger database contract

The PostgreSQL schema is in [`Database/Schema.sql`](./Database/Schema.sql).
Apply it to a new database before starting the API. The schema requires
PostgreSQL 11 or later.

## Money and weights

- `weight_grams` is a whole number of grams.
- `default_price` and item `unit_price` are currency units per kilogram.
- Calculate a line amount as
  `ROUND(weight_grams::numeric / 1000 * unit_price, 2)`.
- `payments.amount` is in the same currency used by the deployment. This
  schema does not store a currency code, so one deployment must not mix
  currencies.

## Recycler payments and balances

- A payment belongs to a recycler and enterprise, not directly to a sale.
  Allocations are optional: an unallocated payment is held on account.
- `payment_allocations` applies part of one payment to a sale belonging to the
  same recycler and enterprise. The database rejects allocations that exceed
  either the payment amount or the sale's remaining billed amount.
- `v_recycler_balance` reports total billed, total paid, and the difference
  for each recycler. All payments count here, whether allocated or on account.
- `v_sale_outstanding` subtracts only allocations from non-corrected payments.
- `v_unallocated_payments` returns active payments with an unallocated balance.
  Allocations to corrected sales become available for reallocation in this
  view.

## Sync contract

- UUID primary keys have no database default. The API/client must create an ID
  before pushing a row and reuse that same ID for retries. The API should
  return the existing result for a retry with the same ID, and reject a reused
  ID whose payload differs.
- `server_seq` is the pull cursor for each table. Keep a separate cursor per
  table, query `server_seq > cursor` in ascending order, and advance the cursor
  only to the highest row returned. `sequence_number` is a business sequence,
  not a pull cursor.
- All push transactions that insert or update synchronized data must serialize
  by enterprise. Acquire this transaction-scoped advisory lock before any
  writes, and hold it until commit:

  ```sql
  BEGIN;
  SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0));
  -- Insert or update rows for this enterprise.
  COMMIT;
  ```

  If a transaction writes for multiple enterprises, acquire all corresponding
  locks in sorted UUID order. Every writer, including administrative jobs,
  must follow this protocol. This ensures a later cursor value cannot commit
  before an earlier value for the same enterprise.
- Master-data updates to `wards`, `enterprises`, `users`, `materials`,
  `recyclers`, `sources`, and `devices` automatically update `updated_at` and
  assign a new `server_seq`.
- `collected_at`, `sale_date`, and `payment_date` are required client event
  timestamps; `created_at` records the server insertion time.

## Ledger and corrections

Collections, collection items, sales, sale items, payments, payment
allocations, and corrections are append-only. Triggers reject update, delete,
and truncate operations. Run the API with a non-owner database role and do not
grant it DDL privileges or permission to disable triggers.

Corrections are separate records and do not remove or modify their target.
Reporting queries must exclude corrected records, matching `target_table` and
`target_id` against corrections for the same enterprise. The schema cannot
enforce that a polymorphic correction target exists or belongs to that
enterprise; the API must validate it.
