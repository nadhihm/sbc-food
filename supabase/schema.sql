-- SBC Food UIN Raden Fatah Palembang - PostgreSQL & Supabase Realtime Schema
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor -> New Query -> Run

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tabel Stan / Tenant Kuliner
CREATE TABLE IF NOT EXISTS public.tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.8,
  is_open BOOLEAN NOT NULL DEFAULT true,
  open_time TEXT NOT NULL DEFAULT '07:30',
  close_time TEXT NOT NULL DEFAULT '17:00',
  schedule_mode TEXT NOT NULL DEFAULT 'biasa',
  avatar TEXT NOT NULL,
  queue_prefix TEXT NOT NULL
);

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS open_time TEXT NOT NULL DEFAULT '07:30';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS close_time TEXT NOT NULL DEFAULT '17:00';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS schedule_mode TEXT NOT NULL DEFAULT 'biasa';

-- 2. Tabel Akun Login Mitra Stan (Password terenkripsi bcrypt, terkunci via RLS)
CREATE TABLE IF NOT EXISTS public.tenant_accounts (
  id SERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.tenant_accounts ENABLE ROW LEVEL SECURITY;

-- 3. Tabel Menu Kuliner Per Stan
CREATE TABLE IF NOT EXISTS public.menus (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price INTEGER NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('makanan', 'minuman', 'snack')),
  image_url TEXT NOT NULL,
  is_popular BOOLEAN NOT NULL DEFAULT false,
  is_available BOOLEAN NOT NULL DEFAULT true,
  spicy_level INTEGER NOT NULL DEFAULT 0
);

-- 4. Tabel Transaksi Utama (Header Pesanan Mahasiswa)
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  table_number TEXT NOT NULL,
  order_type TEXT NOT NULL CHECK (order_type IN ('dine-in', 'takeaway')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('qris', 'tunai_kasir')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('menunggu_pembayaran', 'lunas', 'dibatalkan')),
  overall_status TEXT NOT NULL CHECK (overall_status IN ('diproses', 'siap_ambil', 'selesai', 'dibatalkan')),
  total_amount INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Sub-Order Terisolasi Per Stan (Tiket Dapur & Antrean)
CREATE TABLE IF NOT EXISTS public.tenant_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  tenant_name TEXT NOT NULL,
  queue_number TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('antri', 'dimasak', 'siap', 'selesai', 'dibatalkan')),
  subtotal INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tabel Detail Item Pesanan
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_order_id UUID NOT NULL REFERENCES public.tenant_orders(id) ON DELETE CASCADE,
  menu_id TEXT NOT NULL REFERENCES public.menus(id),
  menu_name TEXT NOT NULL,
  price INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  notes TEXT
);

-- Fungsi RPC Verifikasi Login Stan (Aman tanpa mengekspos hash password ke frontend)
CREATE OR REPLACE FUNCTION public.verify_tenant_login(p_username TEXT, p_password TEXT)
RETURNS TABLE (
  tenant_id TEXT,
  username TEXT,
  tenant_name TEXT,
  location TEXT,
  avatar TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    t.id,
    ta.username,
    t.name,
    t.location,
    t.avatar
  FROM public.tenant_accounts ta
  JOIN public.tenants t ON t.id = ta.tenant_id
  WHERE LOWER(ta.username) = LOWER(TRIM(p_username))
    AND ta.password_hash = crypt(p_password, ta.password_hash);
END;
$$;

-- Seed Data 4 Stan SBC Food
INSERT INTO public.tenants (id, name, category, location, rating, is_open, avatar, queue_prefix)
VALUES
  ('t-3d', 'Kantin 3D', 'Pempek, Tekwan & Jajanan', 'Stan 01 - Sayap Kanan', 4.8, true, '🍲', 'A'),
  ('t-pempek', 'Pempek Cek Ayu', 'Khas Palembang', 'Stan 03 - Tengah', 4.9, true, '🥟', 'B'),
  ('t-jus', 'Aneka Jus Buah Segar', 'Minuman Sehat', 'Stan 05 - Sayap Kiri', 4.7, true, '🥤', 'C'),
  ('t-kopi', 'SBC Coffee & Toast', 'Kopi & Roti Bakar', 'Stan 07 - Pintu Masuk', 4.8, true, '☕', 'D')
ON CONFLICT (id) DO NOTHING;

-- Seed Akun Stan Resmi
INSERT INTO public.tenant_accounts (tenant_id, username, password_hash)
VALUES
  ('t-3d', 'kantin3d', crypt('Kantin3D#2026', gen_salt('bf'))),
  ('t-pempek', 'pempek', crypt('Pempek#2026', gen_salt('bf'))),
  ('t-jus', 'jus', crypt('JusSegar#2026', gen_salt('bf'))),
  ('t-kopi', 'kopi', crypt('SbcKopi#2026', gen_salt('bf')))
ON CONFLICT (tenant_id) DO NOTHING;

-- Seed Daftar Menu Awal
INSERT INTO public.menus (id, tenant_id, name, description, price, category, image_url, is_popular, is_available, spicy_level)
VALUES
  ('m-3d-1', 't-3d', 'Model Tahu', 'Model ikan goreng isi tahu lembut disajikan dengan kuah kaldu udang gurih, soun, timun, dan taburan bawang goreng.', 7000, 'makanan', '/images/kantin3d/model-tahu.jpg', true, true, 0),
  ('m-3d-2', 't-3d', 'Model Telur', 'Model ikan goreng isi telur utuh dalam kuah kaldu udang hangat lengkap dengan soun, timun segar, dan seledri.', 9000, 'makanan', '/images/kantin3d/model-telur.jpg', true, true, 0),
  ('m-3d-3', 't-3d', 'Tekwan', 'Bola-bola pempek ikan khas Palembang dengan kuah kaldu udang gurih, soun, jamur kuping, bengkoang, dan daun bawang.', 7000, 'makanan', '/images/kantin3d/tekwan.jpg', true, true, 0),
  ('m-3d-4', 't-3d', 'Model Tahu + Mie', 'Model tahu gurih dipadukan dengan mie kuning kenyal, kuah kaldu udang hangat, timun segar, dan bawang goreng.', 11000, 'makanan', '/images/kantin3d/model-tahu-mie.jpg', false, true, 0),
  ('m-3d-5', 't-3d', 'Model Telur + Mie', 'Model telur utuh yang mengenyangkan dengan tambahan mie kuning kenyal dalam kuah kaldu udang gurih khas Palembang.', 13000, 'makanan', '/images/kantin3d/model-telur-mie.jpg', true, true, 0),
  ('m-3d-6', 't-3d', 'Pempek Kapal Selam', 'Pempek ikan besar isi telur utuh digoreng keemasan, disajikan dengan cuko hitam kental dan irisan timun segar.', 10000, 'makanan', '/images/kantin3d/pempek-kapal-selam.jpg', true, true, 1),
  ('m-3d-7', 't-3d', 'Aneka Pempek', 'Pilihan pempek satuan kecil (lenjer, adaan, telur kecil, atau kulit) lengkap dengan cuko asli Palembang.', 2000, 'makanan', '/images/kantin3d/aneka-pempek.jpg', false, true, 1),
  ('m-3d-8', 't-3d', 'Somai (1 Pcs)', 'Siomay ikan kukus lembut satuan (1 pcs) dengan taburan wortel parut, nikmat disantap hangat.', 2000, 'snack', '/images/kantin3d/somai.jpg', false, true, 0),
  ('m-3d-9', 't-3d', 'Srikaya (1 Pcs)', 'Jajanan tradisional Palembang berbahan santan, telur, dan daun pandan harum bertekstur lembut manis (1 pcs).', 2000, 'snack', '/images/kantin3d/srikaya.jpg', false, true, 0),
  ('m-3d-10', 't-3d', 'Agar-Agar (1 Pcs)', 'Puding agar-agar lapis merah santan segar bercita rasa manis lembut (1 pcs).', 2000, 'snack', '/images/kantin3d/agar-agar.jpg', false, true, 0),
  ('m-pmpk-1', 't-pempek', 'Paket Pempek Campur (5 Pcs)', 'Kombinasi 2 lenjer kecil, 2 adaan, dan 1 pempek kulit gurih dengan cuko asli gula batok Linggau yang kental pedas asam.', 20000, 'makanan', 'https://images.unsplash.com/photo-1626804475297-41608ea09aeb?w=600&auto=format&fit=crop&q=80', true, true, 2),
  ('m-pmpk-2', 't-pempek', 'Pempek Kapal Selam Telur Utuh', 'Pempek ikan tenggiri ukuran besar berisi satu butir telur ayam utuh, digoreng garing di luar lembut di dalam.', 16000, 'makanan', 'https://images.unsplash.com/photo-1541832676-9b763b0239ab?w=600&auto=format&fit=crop&q=80', true, true, 0),
  ('m-pmpk-3', 't-pempek', 'Lenggang Panggang Daun Pisang', 'Adonan pempek dipanggang bersama telur bebek beralas daun pisang harum dengan taburan ebi bubuk.', 15000, 'makanan', 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80', false, true, 0),
  ('m-pmpk-4', 't-pempek', 'Es Kacang Merah Khas Palembang', 'Kacang merah empuk manis berpadu es serut, sirup merah, santan gurih, dan kental manis cokelat.', 10000, 'minuman', 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&auto=format&fit=crop&q=80', true, true, 0),
  ('m-jus-1', 't-jus', 'Jus Alpukat Kocok Coklat', 'Alpukat mentega asli dikocok kental dengan susu kental manis cokelat dan es serut dingin.', 12000, 'minuman', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80', true, true, 0),
  ('m-jus-2', 't-jus', 'Jus Mangga Harum Manis', 'Potongan buah mangga segar matang pohon diblender kental manis alami tanpa pemanis buatan.', 10000, 'minuman', 'https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?w=600&auto=format&fit=crop&q=80', true, true, 0),
  ('m-jus-3', 't-jus', 'Jus Buah Naga Merah', 'Kaya antioksidan dan serat, warna merah alami pekat dengan perasan jeruk nipis segar.', 10000, 'minuman', 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=600&auto=format&fit=crop&q=80', false, true, 0),
  ('m-jus-4', 't-jus', 'Es Jeruk Peras Murni', 'Perasan jeruk medan segar dengan gula pasir asli dan es batu dingin, sensasi asam manis segar.', 7000, 'minuman', 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=600&auto=format&fit=crop&q=80', false, true, 0),
  ('m-kopi-1', 't-kopi', 'Kopi Susu Aren SBC', 'Double shot espresso blend robusta Semendo dengan susu segar creamy dan sirup gula aren organik.', 12000, 'minuman', 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=600&auto=format&fit=crop&q=80', true, true, 0),
  ('m-kopi-2', 't-kopi', 'Roti Bakar Coklat Keju Melted', 'Roti gandum tebal dipanggang renyah dengan isian cokelat lumer dan parutan keju cheddar melimpah.', 13000, 'snack', 'https://images.unsplash.com/photo-1584776296944-ab6fb57b0bdd?w=600&auto=format&fit=crop&q=80', true, true, 0),
  ('m-kopi-3', 't-kopi', 'Dimsum Ayam Kukus Mentai (4 Pcs)', 'Dimsum ayam padat berbalut saus mentai gurih agak pedas yang ditorch wangi.', 15000, 'snack', 'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=600&auto=format&fit=crop&q=80', false, true, 0)
ON CONFLICT (id) DO NOTHING;

-- Aktifkan Realtime agar pesanan dan status stok langsung masuk lintas HP
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tenants;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.menus;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tenant_orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Kebijakan RLS (Row Level Security) agar data operasional bisa diakses & Realtime berjalan antar perangkat
-- Catatan: public.tenant_accounts tetap terkunci tanpa policy SELECT (hanya bisa dicek lewat fungsi RPC verify_tenant_login)
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read tenants" ON public.tenants;
CREATE POLICY "Public read tenants" ON public.tenants FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow update tenants open status" ON public.tenants;
CREATE POLICY "Allow update tenants open status" ON public.tenants FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public read menus" ON public.menus;
CREATE POLICY "Public read menus" ON public.menus FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow insert menus" ON public.menus;
CREATE POLICY "Allow insert menus" ON public.menus FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow update menus stock" ON public.menus;
CREATE POLICY "Allow update menus stock" ON public.menus FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public read orders" ON public.orders;
CREATE POLICY "Public read orders" ON public.orders FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow insert orders" ON public.orders;
CREATE POLICY "Allow insert orders" ON public.orders FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow update orders" ON public.orders;
CREATE POLICY "Allow update orders" ON public.orders FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public read tenant_orders" ON public.tenant_orders;
CREATE POLICY "Public read tenant_orders" ON public.tenant_orders FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow insert tenant_orders" ON public.tenant_orders;
CREATE POLICY "Allow insert tenant_orders" ON public.tenant_orders FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow update tenant_orders" ON public.tenant_orders;
CREATE POLICY "Allow update tenant_orders" ON public.tenant_orders FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public read order_items" ON public.order_items;
CREATE POLICY "Public read order_items" ON public.order_items FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow insert order_items" ON public.order_items;
CREATE POLICY "Allow insert order_items" ON public.order_items FOR INSERT WITH CHECK (true);

-- 7. Tabel Akun Kasir Sentral & Admin BLU (Password terenkripsi bcrypt, terkunci via RLS)
CREATE TABLE IF NOT EXISTS public.cashier_accounts (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('kasir', 'admin_blu')),
  role_label TEXT NOT NULL,
  counter TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.cashier_accounts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.verify_cashier_login(p_username TEXT, p_password TEXT)
RETURNS TABLE (
  username TEXT,
  full_name TEXT,
  role TEXT,
  role_label TEXT,
  counter TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    ca.username,
    ca.full_name,
    ca.role,
    ca.role_label,
    ca.counter
  FROM public.cashier_accounts ca
  WHERE LOWER(ca.username) = LOWER(TRIM(p_username))
    AND ca.password_hash = crypt(p_password, ca.password_hash);
END;
$$;

INSERT INTO public.cashier_accounts (username, password_hash, full_name, role, role_label, counter)
VALUES
  ('kasir01', crypt('KasirSBC#2026', gen_salt('bf')), 'Petugas Kasir Loket 1', 'kasir', 'Kasir Sentral BLU', 'Loket Sentral 01'),
  ('adminblu', crypt('AdminBLU#2026', gen_salt('bf')), 'Pengelola Sentra BLU', 'admin_blu', 'Admin Keuangan BLU', 'Kantor Pengelola SBC')
ON CONFLICT (username) DO NOTHING;

-- 8. Tabel Ulasan Pembeli Terverifikasi (Wajib Struk LUNAS, Real-Time)
CREATE TABLE IF NOT EXISTS public.reviews (
  id TEXT PRIMARY KEY,
  menu_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  verified_order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  sentiment TEXT NOT NULL CHECK (sentiment IN ('positive', 'negative')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (verified_order_id, tenant_id, menu_id)
);

-- Trigger otomatis memperbarui rata-rata rating di tabel public.tenants setiap ada ulasan baru
CREATE OR REPLACE FUNCTION public.sync_tenant_average_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  target_tenant TEXT;
  avg_score NUMERIC(2,1);
BEGIN
  target_tenant := COALESCE(NEW.tenant_id, OLD.tenant_id);
  SELECT ROUND(AVG(rating)::numeric, 1) INTO avg_score
  FROM public.reviews
  WHERE tenant_id = target_tenant;

  IF avg_score IS NOT NULL THEN
    UPDATE public.tenants SET rating = avg_score WHERE id = target_tenant;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_tenant_rating ON public.reviews;
CREATE TRIGGER trg_sync_tenant_rating
AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.sync_tenant_average_rating();

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read reviews" ON public.reviews;
CREATE POLICY "Public read reviews" ON public.reviews FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow insert verified reviews" ON public.reviews;
CREATE POLICY "Allow insert verified reviews" ON public.reviews FOR INSERT WITH CHECK (true);


