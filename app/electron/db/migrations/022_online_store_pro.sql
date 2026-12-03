-- =============================================================================
-- Migration 022: Phase 34 Online Store Pro Controls & Featured Items
-- =============================================================================

ALTER TABLE online_store_config ADD COLUMN delivery_eta TEXT DEFAULT 'Same-Day Delivery';
ALTER TABLE online_store_config ADD COLUMN accept_pickup INTEGER NOT NULL DEFAULT 1;
ALTER TABLE online_store_items ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0;
