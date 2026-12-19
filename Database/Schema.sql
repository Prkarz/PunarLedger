--SEQUENCE ARE USED FOR SERVER SEQUENCE NUMBERS (SYNC PULL CURSOR)
--SEQUENCE WORKS BY INCREMENTING A COUNTER AND RETURNING THE NEXT VALUE WHEN CALLED.
CREATE SEQUENCE IF NOT EXISTS sync_seq;
CREATE SEQUENCE IF NOT EXISTS sales_sequence_number_seq;
CREATE SEQUENCE IF NOT EXISTS payments_sequence_number_seq;
CREATE SEQUENCE IF NOT EXISTS corrections_sequence_number_seq;

--TABLES AND VIEWS
CREATE TABLE IF NOT EXISTS wards (
    id         UUID PRIMARY KEY,
    name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
    city       TEXT NOT NULL CHECK (char_length(city) BETWEEN 2 AND 100),
    server_seq BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS enterprises (
    id         UUID PRIMARY KEY,
    name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
    ward_id    UUID NOT NULL REFERENCES wards(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY,
    full_name     TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
    phone_number  TEXT NOT NULL UNIQUE CHECK (phone_number ~ '^\+?[0-9]{10,15}$'),
    enterprise_id UUID NOT NULL REFERENCES enterprises(id),
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('admin', 'supervisor', 'collector')),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq    BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, enterprise_id)
);

CREATE TABLE IF NOT EXISTS devices (
    id           UUID PRIMARY KEY,
    user_id      UUID NOT NULL REFERENCES users(id),
    device_name  TEXT NOT NULL CHECK (char_length(device_name) BETWEEN 1 AND 100),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, user_id)
);


CREATE TABLE IF NOT EXISTS materials (
    id            UUID PRIMARY KEY,
    enterprise_id UUID NOT NULL REFERENCES enterprises(id),
    name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
    default_price NUMERIC(12, 2) NOT NULL CHECK (default_price >= 0),  -- per kg
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq    BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, enterprise_id)
);

CREATE TABLE IF NOT EXISTS recyclers (
    id            UUID PRIMARY KEY,
    full_name     TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
    phone_number  TEXT NOT NULL CHECK (phone_number ~ '^\+?[0-9]{10,15}$'),
    enterprise_id UUID NOT NULL REFERENCES enterprises(id),
    address       TEXT NOT NULL CHECK (char_length(address) BETWEEN 2 AND 200),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq    BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, enterprise_id),
    UNIQUE (enterprise_id, phone_number)
);

CREATE TABLE IF NOT EXISTS sources (
    id            UUID PRIMARY KEY,
    enterprise_id UUID NOT NULL REFERENCES enterprises(id),
    name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
    source_type   TEXT NOT NULL CHECK (char_length(source_type) BETWEEN 1 AND 50),
    address       TEXT NOT NULL CHECK (char_length(address) BETWEEN 2 AND 200),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq    BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, enterprise_id)
);


CREATE TABLE IF NOT EXISTS collections (
    id              UUID PRIMARY KEY,
    enterprise_id   UUID NOT NULL REFERENCES enterprises(id),
    source_id       UUID,
    collector_id    UUID NOT NULL,
    device_id       UUID NOT NULL,
    collected_at    TIMESTAMPTZ NOT NULL,
    device_sequence BIGINT NOT NULL CHECK (device_sequence >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq      BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    FOREIGN KEY (source_id, enterprise_id)    REFERENCES sources(id, enterprise_id),
    FOREIGN KEY (collector_id, enterprise_id) REFERENCES users(id, enterprise_id),
    FOREIGN KEY (device_id, collector_id)     REFERENCES devices(id, user_id),
    UNIQUE (device_id, device_sequence),
    UNIQUE (id, enterprise_id)
);

CREATE TABLE IF NOT EXISTS collection_items (
    id            UUID PRIMARY KEY,
    collection_id UUID NOT NULL,
    enterprise_id UUID NOT NULL,
    material_id   UUID NOT NULL,
    weight_grams  INTEGER NOT NULL CHECK (weight_grams > 0),
    unit_price    NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq    BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    FOREIGN KEY (collection_id, enterprise_id) REFERENCES collections(id, enterprise_id),
    FOREIGN KEY (material_id, enterprise_id)   REFERENCES materials(id, enterprise_id)
);


CREATE TABLE IF NOT EXISTS sales (
    id              UUID PRIMARY KEY,
    enterprise_id   UUID NOT NULL REFERENCES enterprises(id),
    recycler_id     UUID NOT NULL,
    created_by      UUID NOT NULL,
    sale_date       TIMESTAMPTZ NOT NULL,
    vehicle_number  TEXT NOT NULL CHECK (char_length(vehicle_number) BETWEEN 1 AND 30),
    sequence_number BIGINT NOT NULL DEFAULT nextval('sales_sequence_number_seq') UNIQUE,
    note            TEXT CHECK (char_length(note) <= 255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq      BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    FOREIGN KEY (recycler_id, enterprise_id) REFERENCES recyclers(id, enterprise_id),
    FOREIGN KEY (created_by, enterprise_id)  REFERENCES users(id, enterprise_id),
    UNIQUE (id, enterprise_id),
    UNIQUE (id, enterprise_id, recycler_id)
);

CREATE TABLE IF NOT EXISTS sale_items (
    id            UUID PRIMARY KEY,
    sale_id       UUID NOT NULL,
    enterprise_id UUID NOT NULL,
    material_id   UUID NOT NULL,
    weight_grams  INTEGER NOT NULL CHECK (weight_grams > 0),
    unit_price    NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq    BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    FOREIGN KEY (sale_id, enterprise_id)     REFERENCES sales(id, enterprise_id),
    FOREIGN KEY (material_id, enterprise_id) REFERENCES materials(id, enterprise_id)
);

-- A payment belongs to a recycler (lump sums allowed). Allocations optionally
-- tie parts of a payment to specific sales.

CREATE TABLE IF NOT EXISTS payments (
    id               UUID PRIMARY KEY,
    enterprise_id    UUID NOT NULL,
    recycler_id      UUID NOT NULL,
    created_by       UUID NOT NULL,
    payment_date     TIMESTAMPTZ NOT NULL,
    amount           NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method   TEXT NOT NULL CHECK (char_length(payment_method) BETWEEN 1 AND 30),
    sequence_number  BIGINT NOT NULL DEFAULT nextval('payments_sequence_number_seq'),
    reference_number TEXT CHECK (char_length(reference_number) <= 50),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq       BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    FOREIGN KEY (recycler_id, enterprise_id) REFERENCES recyclers(id, enterprise_id),
    FOREIGN KEY (created_by, enterprise_id)  REFERENCES users(id, enterprise_id),
    UNIQUE (id, enterprise_id, recycler_id)
);

CREATE TABLE IF NOT EXISTS payment_allocations (
    id            UUID PRIMARY KEY,
    enterprise_id UUID NOT NULL,
    recycler_id   UUID NOT NULL,
    payment_id    UUID NOT NULL,
    sale_id       UUID NOT NULL,
    amount        NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq    BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    FOREIGN KEY (payment_id, enterprise_id, recycler_id)
        REFERENCES payments(id, enterprise_id, recycler_id),
    FOREIGN KEY (sale_id, enterprise_id, recycler_id)
        REFERENCES sales(id, enterprise_id, recycler_id)
);


CREATE TABLE IF NOT EXISTS corrections (
    id              UUID PRIMARY KEY,
    enterprise_id   UUID NOT NULL REFERENCES enterprises(id),
    target_table    TEXT NOT NULL
        CHECK (target_table IN ('collections', 'sales', 'payments', 'payment_allocations')),
    target_id       UUID NOT NULL,
    reason          TEXT NOT NULL CHECK (char_length(reason) BETWEEN 2 AND 255),
    created_by      UUID NOT NULL,
    sequence_number BIGINT NOT NULL DEFAULT nextval('corrections_sequence_number_seq'),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_seq      BIGINT NOT NULL DEFAULT nextval('sync_seq'),
    FOREIGN KEY (created_by, enterprise_id) REFERENCES users(id, enterprise_id),
    UNIQUE (target_table, target_id)
);



--NEW THINGS 
--THIS IS A NEW TABLE FOR TRACKING USAGE EVENTS OF APPLICATIONS BY COMPANIES
--v_active_collections is a view that filters out collections that have been corrected (voided) by checking the corrections table. Similar views are created for sales, payments, and allocations to ensure that only active (non-voided) records are considered in calculations and reports.
CREATE OR REPLACE VIEW v_active_collections AS
SELECT c.* FROM collections c
WHERE NOT EXISTS (SELECT 1 FROM corrections x
                  WHERE x.target_table = 'collections' AND x.target_id = c.id);

CREATE OR REPLACE VIEW v_active_sales AS
SELECT s.* FROM sales s
WHERE NOT EXISTS (SELECT 1 FROM corrections x
                  WHERE x.target_table = 'sales' AND x.target_id = s.id);

CREATE OR REPLACE VIEW v_active_payments AS
SELECT p.* FROM payments p
WHERE NOT EXISTS (SELECT 1 FROM corrections x
                  WHERE x.target_table = 'payments' AND x.target_id = p.id);

-- an allocation counts only if it, its payment and its sale are all not voided
CREATE OR REPLACE VIEW v_active_allocations AS
SELECT a.* FROM payment_allocations a
WHERE NOT EXISTS (SELECT 1 FROM corrections x
                  WHERE x.target_table = 'payment_allocations' AND x.target_id = a.id)
  AND EXISTS (SELECT 1 FROM v_active_payments p WHERE p.id = a.payment_id)
  AND EXISTS (SELECT 1 FROM v_active_sales s    WHERE s.id = a.sale_id);


CREATE OR REPLACE FUNCTION update_master_sync_metadata()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := CURRENT_TIMESTAMP;
    NEW.server_seq := nextval('sync_seq');
    RETURN NEW;
END;
$$;


--THESE TRIGGERS ENSURE THAT WHENEVER A ROW IS UPDATED IN THE TABLES, THE UPDATED_AT TIMESTAMP AND SERVER_SEQ ARE AUTOMATICALLY UPDATED. THIS IS IMPORTANT FOR SYNCING DATA BETWEEN CLIENTS AND SERVER, AS IT PROVIDES A WAY TO TRACK CHANGES AND ENSURE CONSISTENCY.
DROP TRIGGER IF EXISTS trg_wards_sync_metadata ON wards;
CREATE TRIGGER trg_wards_sync_metadata BEFORE UPDATE ON wards
    FOR EACH ROW EXECUTE FUNCTION update_master_sync_metadata();
DROP TRIGGER IF EXISTS trg_enterprises_sync_metadata ON enterprises;
CREATE TRIGGER trg_enterprises_sync_metadata BEFORE UPDATE ON enterprises
    FOR EACH ROW EXECUTE FUNCTION update_master_sync_metadata();
DROP TRIGGER IF EXISTS trg_users_sync_metadata ON users;
CREATE TRIGGER trg_users_sync_metadata BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_master_sync_metadata();
DROP TRIGGER IF EXISTS trg_materials_sync_metadata ON materials;
CREATE TRIGGER trg_materials_sync_metadata BEFORE UPDATE ON materials
    FOR EACH ROW EXECUTE FUNCTION update_master_sync_metadata();
DROP TRIGGER IF EXISTS trg_recyclers_sync_metadata ON recyclers;
CREATE TRIGGER trg_recyclers_sync_metadata BEFORE UPDATE ON recyclers
    FOR EACH ROW EXECUTE FUNCTION update_master_sync_metadata();
DROP TRIGGER IF EXISTS trg_sources_sync_metadata ON sources;
CREATE TRIGGER trg_sources_sync_metadata BEFORE UPDATE ON sources
    FOR EACH ROW EXECUTE FUNCTION update_master_sync_metadata();


--REPLACE FUNCTION reject_ledger_mutation() IS USED TO PREVENT UPDATES OR DELETES ON CERTAIN TABLES, MAKING THEM APPEND-ONLY. THIS IS IMPORTANT FOR AUDIT TRAILS AND DATA INTEGRITY, ENSURING THAT HISTORICAL RECORDS ARE PRESERVED.
CREATE OR REPLACE FUNCTION reject_ledger_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Rows in % are append-only', TG_TABLE_NAME
        USING ERRCODE = '55000';
END;
$$;

CREATE OR REPLACE FUNCTION require_parent_same_tx()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    parent_ts TIMESTAMPTZ;
BEGIN
    IF TG_TABLE_NAME = 'sale_items' THEN
        SELECT created_at INTO parent_ts FROM sales WHERE id = NEW.sale_id;
    ELSE
        SELECT created_at INTO parent_ts FROM collections WHERE id = NEW.collection_id;
    END IF;
    IF parent_ts IS DISTINCT FROM CURRENT_TIMESTAMP THEN
        RAISE EXCEPTION 'Items can only be inserted together with their parent record'
            USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sale_items_parent_tx ON sale_items;
CREATE TRIGGER trg_sale_items_parent_tx BEFORE INSERT ON sale_items
    FOR EACH ROW EXECUTE FUNCTION require_parent_same_tx();
DROP TRIGGER IF EXISTS trg_collection_items_parent_tx ON collection_items;
CREATE TRIGGER trg_collection_items_parent_tx BEFORE INSERT ON collection_items
    FOR EACH ROW EXECUTE FUNCTION require_parent_same_tx();


CREATE OR REPLACE FUNCTION validate_payment_allocation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    payment_amount    NUMERIC;
    payment_allocated NUMERIC;
    sale_amount       NUMERIC;
    sale_allocated    NUMERIC;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.enterprise_id::text, 0));

    SELECT p.amount INTO payment_amount
    FROM v_active_payments p
    WHERE p.id = NEW.payment_id
      AND p.enterprise_id = NEW.enterprise_id
      AND p.recycler_id = NEW.recycler_id;

    IF payment_amount IS NULL THEN
        RAISE EXCEPTION 'Payment is missing or has been corrected';
    END IF;

    -- only live allocations count (voided allocations / voided sales are ignored)
    SELECT COALESCE(SUM(a.amount), 0) INTO payment_allocated
    FROM v_active_allocations a
    WHERE a.payment_id = NEW.payment_id;

    IF payment_allocated + NEW.amount > payment_amount THEN
        RAISE EXCEPTION 'Allocation exceeds the payment amount';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM v_active_sales s
        WHERE s.id = NEW.sale_id
          AND s.enterprise_id = NEW.enterprise_id
          AND s.recycler_id = NEW.recycler_id
    ) THEN
        RAISE EXCEPTION 'Sale is missing or has been corrected';
    END IF;

    SELECT COALESCE(SUM(ROUND(si.weight_grams::numeric / 1000 * si.unit_price, 2)), 0)
    INTO sale_amount
    FROM sale_items si
    WHERE si.sale_id = NEW.sale_id
      AND si.enterprise_id = NEW.enterprise_id;

    SELECT COALESCE(SUM(a.amount), 0) INTO sale_allocated
    FROM v_active_allocations a
    WHERE a.sale_id = NEW.sale_id;

    IF sale_allocated + NEW.amount > sale_amount THEN
        RAISE EXCEPTION 'Allocation exceeds the sale outstanding amount';
    END IF;

    RETURN NEW;
END;
$$;


DROP TRIGGER IF EXISTS trg_validate_payment_allocation ON payment_allocations;
CREATE TRIGGER trg_validate_payment_allocation BEFORE INSERT ON payment_allocations
    FOR EACH ROW EXECUTE FUNCTION validate_payment_allocation();


DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'collections', 'collection_items', 'sales', 'sale_items',
        'payments', 'payment_allocations', 'corrections'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', 'trg_' || t || '_append_only', t);
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON %I
             FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation()',
            'trg_' || t || '_append_only', t);
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', 'trg_' || t || '_no_truncate', t);
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE TRUNCATE ON %I
             FOR EACH STATEMENT EXECUTE FUNCTION reject_ledger_mutation()',
            'trg_' || t || '_no_truncate', t);
    END LOOP;
END;
$$;

CREATE OR REPLACE VIEW v_stock AS
WITH collected AS (
    SELECT ci.enterprise_id, ci.material_id, SUM(ci.weight_grams) AS grams
    FROM collection_items ci
    JOIN v_active_collections c ON c.id = ci.collection_id
    GROUP BY ci.enterprise_id, ci.material_id
), sold AS (
    SELECT si.enterprise_id, si.material_id, SUM(si.weight_grams) AS grams
    FROM sale_items si
    JOIN v_active_sales s ON s.id = si.sale_id
    GROUP BY si.enterprise_id, si.material_id
)
SELECT m.enterprise_id,
       m.id   AS material_id,
       m.name AS material_name,
       COALESCE(c.grams, 0)                        AS collected_grams,
       COALESCE(s.grams, 0)                        AS sold_grams,
       COALESCE(c.grams, 0) - COALESCE(s.grams, 0) AS stock_grams
FROM materials m
LEFT JOIN collected c ON c.material_id = m.id AND c.enterprise_id = m.enterprise_id
LEFT JOIN sold      s ON s.material_id = m.id AND s.enterprise_id = m.enterprise_id;

CREATE OR REPLACE VIEW v_sale_totals AS
SELECT s.id AS sale_id, s.enterprise_id, s.recycler_id, s.sale_date,
       COALESCE(SUM(ROUND(si.weight_grams::numeric / 1000 * si.unit_price, 2)), 0) AS total_amount
FROM v_active_sales s
LEFT JOIN sale_items si ON si.sale_id = s.id AND si.enterprise_id = s.enterprise_id
GROUP BY s.id, s.enterprise_id, s.recycler_id, s.sale_date;


CREATE OR REPLACE VIEW v_recycler_balance AS
SELECT r.id AS recycler_id,
       r.enterprise_id,
       r.full_name AS recycler_name,
       COALESCE(b.billed, 0)                       AS billed_amount,
       COALESCE(p.paid, 0)                         AS paid_amount,
       COALESCE(b.billed, 0) - COALESCE(p.paid, 0) AS outstanding_amount
FROM recyclers r
LEFT JOIN (SELECT enterprise_id, recycler_id, SUM(total_amount) AS billed
           FROM v_sale_totals GROUP BY enterprise_id, recycler_id) b
       ON b.recycler_id = r.id AND b.enterprise_id = r.enterprise_id
LEFT JOIN (SELECT enterprise_id, recycler_id, SUM(amount) AS paid
           FROM v_active_payments GROUP BY enterprise_id, recycler_id) p
       ON p.recycler_id = r.id AND p.enterprise_id = r.enterprise_id;


CREATE OR REPLACE VIEW v_sale_outstanding AS
SELECT t.sale_id, t.enterprise_id, t.recycler_id, t.sale_date,
       t.total_amount                                AS billed_amount,
       COALESCE(a.allocated, 0)                      AS allocated_amount,
       t.total_amount - COALESCE(a.allocated, 0)     AS outstanding_amount
FROM v_sale_totals t
LEFT JOIN (SELECT sale_id, SUM(amount) AS allocated
           FROM v_active_allocations GROUP BY sale_id) a ON a.sale_id = t.sale_id;


CREATE OR REPLACE VIEW v_unallocated_payments AS
SELECT p.id AS payment_id, p.enterprise_id, p.recycler_id, p.payment_date, p.amount,
       COALESCE(a.allocated, 0)            AS allocated_amount,
       p.amount - COALESCE(a.allocated, 0) AS unallocated_amount
FROM v_active_payments p
LEFT JOIN (SELECT payment_id, SUM(amount) AS allocated
           FROM v_active_allocations GROUP BY payment_id) a ON a.payment_id = p.id
WHERE p.amount > COALESCE(a.allocated, 0);


CREATE INDEX IF NOT EXISTS idx_wards_sync            ON wards(server_seq);
CREATE INDEX IF NOT EXISTS idx_enterprises_sync      ON enterprises(server_seq);
CREATE INDEX IF NOT EXISTS idx_users_sync            ON users(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_materials_sync        ON materials(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_recyclers_sync        ON recyclers(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_sources_sync          ON sources(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_collections_sync      ON collections(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_collection_items_sync ON collection_items(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_sales_sync            ON sales(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_sale_items_sync       ON sale_items(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_payments_sync         ON payments(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_allocations_sync      ON payment_allocations(enterprise_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_corrections_sync      ON corrections(enterprise_id, server_seq);


CREATE INDEX IF NOT EXISTS idx_enterprises_ward_id   ON enterprises(ward_id);
CREATE INDEX IF NOT EXISTS idx_users_enterprise_id   ON users(enterprise_id);
CREATE INDEX IF NOT EXISTS idx_devices_user_id       ON devices(user_id);
CREATE INDEX IF NOT EXISTS idx_collections_enterprise_date ON collections(enterprise_id, collected_at);
CREATE INDEX IF NOT EXISTS idx_collections_source_id ON collections(source_id);
CREATE INDEX IF NOT EXISTS idx_collections_collector_id ON collections(collector_id);
CREATE INDEX IF NOT EXISTS idx_collection_items_collection_id ON collection_items(collection_id);
CREATE INDEX IF NOT EXISTS idx_collection_items_material_id ON collection_items(material_id);
CREATE INDEX IF NOT EXISTS idx_sales_enterprise_date ON sales(enterprise_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_recycler_id     ON sales(recycler_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id    ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_material_id ON sale_items(material_id);
CREATE INDEX IF NOT EXISTS idx_payments_enterprise_payment_date ON payments(enterprise_id, payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_recycler_id  ON payments(recycler_id);
CREATE INDEX IF NOT EXISTS idx_allocations_payment_id ON payment_allocations(payment_id);
CREATE INDEX IF NOT EXISTS idx_allocations_sale_id   ON payment_allocations(sale_id);
CREATE INDEX IF NOT EXISTS idx_corrections_target    ON corrections(target_table, target_id);

DROP VIEW IF EXISTS v_unallocated_payments, v_sale_outstanding, v_recycler_balance,
    v_sale_totals, v_stock, v_active_allocations, v_active_payments, v_active_sales,
    v_active_collections;
DROP TABLE IF EXISTS corrections, payment_allocations, payments, sale_items, sales,
    collection_items, collections, sources, recyclers, materials, devices, users,
    enterprises, wards CASCADE;
DROP FUNCTION IF EXISTS validate_payment_allocation(), require_parent_same_tx(),
    reject_ledger_mutation(), update_master_sync_metadata();
DROP SEQUENCE IF EXISTS corrections_sequence_number_seq, payments_sequence_number_seq,
    sales_sequence_number_seq, sync_seq;