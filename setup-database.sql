-- Setup Database Tables for Warehouse Management System (KIRA)
-- Standard PostgreSQL schema for Neon

-- Idempotent table cleanup
DROP TABLE IF EXISTS user_actions, users, items, gudang, suggestions CASCADE;

-- Reusable trigger function to keep updated_at current
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;

-- Create gudang table
CREATE TABLE gudang (
  id VARCHAR(50) PRIMARY KEY,
  nama_gudang VARCHAR(255) NOT NULL,
  icon VARCHAR(50),
  css_class VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create items table (NUMERIC(12,2) supports fractional stock such as Kg/Liter)
CREATE TABLE items (
  id VARCHAR(50) PRIMARY KEY,
  gudang_id VARCHAR(50) NOT NULL REFERENCES gudang(id) ON DELETE CASCADE,
  nama_barang VARCHAR(255) NOT NULL,
  stok_awal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (stok_awal >= 0),
  stok_datang NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (stok_datang >= 0),
  total_stok NUMERIC(12, 2) GENERATED ALWAYS AS (stok_awal + stok_datang) STORED,
  satuan VARCHAR(50),
  catatan TEXT,
  photo TEXT,
  signature TEXT,
  location TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create suggestions table
CREATE TABLE suggestions (
  id SERIAL PRIMARY KEY,
  nama_barang VARCHAR(255) UNIQUE NOT NULL,
  usage_count INTEGER DEFAULT 1,
  last_used TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create users table
-- Note: Default Kepala Dapur account (id: 'KEPALA-DAPUR-001', is_admin: TRUE) is seeded
-- via `npm run seed:kepala` or automatically on Express server startup from env vars.
-- All self-registered accounts start with is_admin = FALSE and cannot register as Kepala Dapur.
CREATE TABLE users (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('Kepala Dapur', 'Akuntansi', 'Pengawas Gizi', 'Admin Gudang', 'Asisten Lapangan', 'user')),
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create user_actions table for audit logging
CREATE TABLE user_actions (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
  action_type VARCHAR(50) NOT NULL,
  action_details TEXT,
  gudang_id VARCHAR(50),
  item_id VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Attach updated_at triggers
CREATE TRIGGER trg_gudang_updated_at
  BEFORE UPDATE ON gudang
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_items_updated_at
  BEFORE UPDATE ON items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Insert default gudang seed data
INSERT INTO gudang (id, nama_gudang, icon, css_class) VALUES
  ('basah', 'Gudang Basah', '💧', 'card-basah'),
  ('kering', 'Gudang Kering', '📦', 'card-kering'),
  ('dapur', 'Gudang Dapur', '🍳', 'card-dapur'),
  ('kimia', 'Gudang Kimia', '🧪', 'card-kimia')
ON CONFLICT (id) DO NOTHING;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_items_gudang_id ON items(gudang_id);
CREATE INDEX IF NOT EXISTS idx_items_created_at ON items(created_at);
CREATE INDEX IF NOT EXISTS idx_suggestions_usage_count ON suggestions(usage_count DESC);
CREATE INDEX IF NOT EXISTS idx_suggestions_nama_barang ON suggestions(nama_barang);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_user_actions_user_id ON user_actions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_actions_created_at ON user_actions(created_at);
