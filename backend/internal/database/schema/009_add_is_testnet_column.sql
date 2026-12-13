ALTER TABLE deposit_addresses ADD COLUMN IF NOT EXISTS is_testnet BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS is_testnet BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE rebalance_records ADD COLUMN IF NOT EXISTS is_testnet BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE observed_transactions ADD COLUMN IF NOT EXISTS is_testnet BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_deposit_addresses_is_testnet ON deposit_addresses(is_testnet);
CREATE INDEX IF NOT EXISTS idx_invoices_is_testnet ON invoices(is_testnet);
CREATE INDEX IF NOT EXISTS idx_rebalance_records_is_testnet ON rebalance_records(is_testnet);
CREATE INDEX IF NOT EXISTS idx_observed_transactions_is_testnet ON observed_transactions(is_testnet);
