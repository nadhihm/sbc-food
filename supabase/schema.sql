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
  verified_by TEXT,
  verified_role TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS verified_by TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS verified_role TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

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
  ('t-pempek', 'Ayam Geprek Mbak''e', 'Ayam Geprek, Nasi Goreng & Rice Bowl', 'Stan 03 - Tengah', 4.9, true, '🍗', 'B'),
  ('t-jus', 'Kedai Mama Focus B', 'Aneka Jus Buah, Minuman Segar & Hangat', 'Stan 05 - Sayap Kiri', 4.8, true, '🥤', 'C'),
  ('t-kopi', 'Martabak dan Takoyaki 73', 'Martabak, Takoyaki & Okonomiyaki', 'Stan 07 - Pintu Masuk', 4.8, true, '🥞', 'D')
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
  ('m-pmpk-1', 't-pempek', 'Nasi Goreng Special', 'Nasi goreng spesial bumbu gurih khas Mbak''e dengan suwiran ayam, telur, kerupuk renyah, dan acar segar.', 10000, 'makanan', '/images/mbake/nasi-goreng-special.jpg', true, true, 1),
  ('m-pmpk-2', 't-pempek', 'Ayam Geprek Saos Richeese', 'Ayam geprek krispi disiram saos keju Richeese lumer gurih pedas lengkap dengan nasi hangat dan lalapan segar.', 10000, 'makanan', '/images/mbake/ayam-geprek-richeese.jpg', true, true, 2),
  ('m-pmpk-3', 't-pempek', 'Nasi Telur Kribo', 'Nasi hangat dengan telur dadar kribo renyah gurih dan irisan timun segar, menu hemat favorit mahasiswa.', 8000, 'makanan', '/images/mbake/nasi-telur-kribo.jpg', true, true, 1),
  ('m-pmpk-4', 't-pempek', 'Ayam Geprek Saos Lada Hitam', 'Ayam geprek renyah dengan siraman saos lada hitam gurih hangat lengkap dengan nasi putih dan timun.', 10000, 'makanan', '/images/mbake/ayam-geprek-lada-hitam.jpg', true, true, 2),
  ('m-pmpk-5', 't-pempek', 'Rice Bowl', 'Rice bowl praktis berisi nasi pulen dengan potongan ayam panggang berbumbu manis gurih dan taburan daun bawang.', 8000, 'makanan', '/images/mbake/rice-bowl.jpg', false, true, 1),
  ('m-jus-1', 't-jus', 'Jus Mangga', 'Jus buah mangga segar manis alami dengan es batu dingin.', 7000, 'minuman', '/images/focus/m-jus-1.svg', true, true, 0),
  ('m-jus-2', 't-jus', 'Jus Strawberry', 'Jus buah strawberry segar asam manis kaya vitamin C.', 7000, 'minuman', '/images/focus/m-jus-2.svg', true, true, 0),
  ('m-jus-3', 't-jus', 'Jus Apel', 'Jus buah apel segar renyah menyegarkan.', 7000, 'minuman', '/images/focus/m-jus-3.svg', false, true, 0),
  ('m-jus-4', 't-jus', 'Jus Pir', 'Jus buah pir manis segar dan ringan di tenggorokan.', 7000, 'minuman', '/images/focus/m-jus-4.svg', false, true, 0),
  ('m-jus-5', 't-jus', 'Jus Anggur', 'Jus buah anggur ungu manis kaya antioksidan.', 7000, 'minuman', '/images/focus/m-jus-5.svg', false, true, 0),
  ('m-jus-6', 't-jus', 'Jus Jambu Biji', 'Jus jambu biji merah kental manis dan segar.', 7000, 'minuman', '/images/focus/m-jus-6.svg', true, true, 0),
  ('m-jus-7', 't-jus', 'Jus Salak', 'Jus salak unik rasa manis sepat menyegarkan.', 7000, 'minuman', '/images/focus/m-jus-7.svg', false, true, 0),
  ('m-jus-8', 't-jus', 'Jus Sirsak', 'Jus sirsak putih segar asam manis lembut.', 7000, 'minuman', '/images/focus/m-jus-8.svg', false, true, 0),
  ('m-jus-9', 't-jus', 'Jus Melon Kuning', 'Jus melon kuning harum manis dan dingin.', 7000, 'minuman', '/images/focus/m-jus-9.svg', false, true, 0),
  ('m-jus-10', 't-jus', 'Jus Melon Hijau', 'Jus melon hijau manis segar pelepas dahaga.', 7000, 'minuman', '/images/focus/m-jus-10.svg', false, true, 0),
  ('m-jus-11', 't-jus', 'Jus Semangka', 'Jus semangka merah segar penuh kesegaran alami.', 7000, 'minuman', '/images/focus/m-jus-11.svg', true, true, 0),
  ('m-jus-12', 't-jus', 'Jus Pepaya', 'Jus pepaya matang manis lembut dan sehat.', 7000, 'minuman', '/images/focus/m-jus-12.svg', false, true, 0),
  ('m-jus-13', 't-jus', 'Jus Jambu Air', 'Jus jambu air renyah segar dan ringan.', 7000, 'minuman', '/images/focus/m-jus-13.svg', false, true, 0),
  ('m-jus-14', 't-jus', 'Jus Nangka', 'Jus nangka wangi manis khas buah tropis.', 7000, 'minuman', '/images/focus/m-jus-14.svg', false, true, 0),
  ('m-jus-15', 't-jus', 'Jus Durian', 'Jus durian legit creamy kaya rasa spesial.', 8000, 'minuman', '/images/focus/m-jus-15.svg', true, true, 0),
  ('m-jus-16', 't-jus', 'Jus Belimbing', 'Jus belimbing segar manis sedikit asam menyegarkan.', 7000, 'minuman', '/images/focus/m-jus-16.svg', false, true, 0),
  ('m-jus-17', 't-jus', 'Jus Ceri', 'Jus ceri merah segar bercita rasa manis berry.', 7000, 'minuman', '/images/focus/m-jus-17.svg', false, true, 0),
  ('m-jus-18', 't-jus', 'Jus Jeruk', 'Jus jeruk manis segar penuh vitamin C.', 7000, 'minuman', '/images/focus/m-jus-18.svg', true, true, 0),
  ('m-jus-19', 't-jus', 'Jus Kelapa', 'Jus kelapa muda segar gurih manis alami.', 7000, 'minuman', '/images/focus/m-jus-19.svg', false, true, 0),
  ('m-jus-20', 't-jus', 'Jus Nanas', 'Jus nanas segar asam manis menyegarkan.', 7000, 'minuman', '/images/focus/m-jus-20.svg', false, true, 0),
  ('m-jus-21', 't-jus', 'Jus Pisang', 'Jus pisang lembut manis mengenyangkan.', 7000, 'minuman', '/images/focus/m-jus-21.svg', false, true, 0),
  ('m-jus-22', 't-jus', 'Jus Rambutan', 'Jus rambutan manis segar khas buah nusantara.', 7000, 'minuman', '/images/focus/m-jus-22.svg', false, true, 0),
  ('m-jus-23', 't-jus', 'Jus Bengkuang', 'Jus bengkuang dingin manis ringan menyegarkan.', 7000, 'minuman', '/images/focus/m-jus-23.svg', false, true, 0),
  ('m-jus-24', 't-jus', 'Jus Leci', 'Jus buah leci wangi manis menyegarkan.', 7000, 'minuman', '/images/focus/m-jus-24.svg', false, true, 0),
  ('m-jus-25', 't-jus', 'Jus Kesemak', 'Jus kesemak manis legit lembut dan unik.', 7000, 'minuman', '/images/focus/m-jus-25.svg', false, true, 0),
  ('m-jus-26', 't-jus', 'Jus Kurma', 'Jus kurma manis alami penambah energi.', 7000, 'minuman', '/images/focus/m-jus-26.svg', false, true, 0),
  ('m-jus-27', 't-jus', 'Jus Kiwi', 'Jus buah kiwi hijau segar asam manis.', 7000, 'minuman', '/images/focus/m-jus-27.svg', false, true, 0),
  ('m-jus-28', 't-jus', 'Es Teh Manis', 'Es teh manis dingin menyegarkan sepanjang hari.', 6000, 'minuman', '/images/focus/m-jus-28.svg', true, true, 0),
  ('m-jus-29', 't-jus', 'Es Teh Susu', 'Perpaduan teh seduh pekat dan susu creamy dingin.', 7000, 'minuman', '/images/focus/m-jus-29.svg', false, true, 0),
  ('m-jus-30', 't-jus', 'Es Kopi', 'Es kopi hitam dingin dengan gula pasir pas.', 6000, 'minuman', '/images/focus/m-jus-30.svg', false, true, 0),
  ('m-jus-31', 't-jus', 'Es Kopi Susu', 'Es kopi susu manis creamy favorit mahasiswa.', 7000, 'minuman', '/images/focus/m-jus-31.svg', true, true, 0),
  ('m-jus-32', 't-jus', 'Es Susu', 'Susu dingin manis gurih dengan es batu segar.', 7000, 'minuman', '/images/focus/m-jus-32.svg', false, true, 0),
  ('m-jus-33', 't-jus', 'Es Soda Susu', 'Minuman soda gembira dingin berpadu susu kental manis.', 8000, 'minuman', '/images/focus/m-jus-33.svg', true, true, 0),
  ('m-jus-34', 't-jus', 'Es Jeruk Peras', 'Perasan jeruk segar dingin manis asam alami.', 7000, 'minuman', '/images/focus/m-jus-34.svg', true, true, 0),
  ('m-jus-35', 't-jus', 'Es Wedang Jahe', 'Wedang jahe dingin rasa hangat pedas manis segar.', 6000, 'minuman', '/images/focus/m-jus-35.svg', false, true, 0),
  ('m-jus-36', 't-jus', 'Es Wedang Jahe Susu', 'Wedang jahe susu dingin lembut beraroma jahe.', 7000, 'minuman', '/images/focus/m-jus-36.svg', false, true, 0),
  ('m-jus-37', 't-jus', 'Es Capucino', 'Es cappuccino creamy dengan buih kopi manis.', 7000, 'minuman', '/images/focus/m-jus-37.svg', false, true, 0),
  ('m-jus-38', 't-jus', 'Es Milo', 'Es coklat malt Milo dingin kental dan nikmat.', 7000, 'minuman', '/images/focus/m-jus-38.svg', true, true, 0),
  ('m-jus-39', 't-jus', 'Es Teh Tarik', 'Es teh tarik berbuih lembut manis gurih.', 7000, 'minuman', '/images/focus/m-jus-39.svg', false, true, 0),
  ('m-jus-40', 't-jus', 'Es Saset', 'Aneka minuman saset dingin aneka rasa pilihan.', 6000, 'minuman', '/images/focus/m-jus-40.svg', false, true, 0),
  ('m-jus-41', 't-jus', 'Es Pop Ice', 'Es blender Pop Ice dingin aneka rasa favorit.', 5000, 'minuman', '/images/focus/m-jus-41.svg', false, true, 0),
  ('m-jus-42', 't-jus', 'Es Nutrina', 'Minuman dingin Es Nutrina segar hemat Rp 5.000.', 5000, 'minuman', '/images/focus/m-jus-42.svg', false, true, 0),
  ('m-jus-43', 't-jus', 'Es Segar Marimas', 'Minuman es Marimas aneka rasa buah super hemat.', 4000, 'minuman', '/images/focus/m-jus-43.svg', false, true, 0),
  ('m-jus-44', 't-jus', 'Es Segar Susu', 'Minuman segar berpadu susu kental manis dingin.', 5000, 'minuman', '/images/focus/m-jus-44.svg', false, true, 0),
  ('m-jus-45', 't-jus', 'Teh (Hangat)', 'Teh hangat seduhan segar peneman santap siang.', 5000, 'minuman', '/images/focus/m-jus-45.svg', false, true, 0),
  ('m-jus-46', 't-jus', 'Teh Susu (Hangat)', 'Teh susu hangat manis gurih menenangkan.', 6000, 'minuman', '/images/focus/m-jus-46.svg', false, true, 0),
  ('m-jus-47', 't-jus', 'Kopi Hitam (Hangat)', 'Kopi hitam panas mantap penambah fokus kuliah.', 5000, 'minuman', '/images/focus/m-jus-47.svg', false, true, 0),
  ('m-jus-48', 't-jus', 'Kopi Susu (Hangat)', 'Kopi susu hangat creamy pas untuk pagi atau sore.', 6000, 'minuman', '/images/focus/m-jus-48.svg', true, true, 0),
  ('m-jus-49', 't-jus', 'Wedang Jahe (Hangat)', 'Wedang jahe panas menghangatkan tubuh.', 5000, 'minuman', '/images/focus/m-jus-49.svg', false, true, 0),
  ('m-jus-50', 't-jus', 'Wedang Jahe Susu (Hangat)', 'Wedang jahe susu hangat lembut kaya rempah.', 6000, 'minuman', '/images/focus/m-jus-50.svg', false, true, 0),
  ('m-jus-51', 't-jus', 'Cappucino (Hangat)', 'Cappuccino panas aromatik dan creamy.', 6000, 'minuman', '/images/focus/m-jus-51.svg', false, true, 0),
  ('m-jus-52', 't-jus', 'Milo (Hangat)', 'Coklat malt Milo hangat manis dan nikmat.', 6000, 'minuman', '/images/focus/m-jus-52.svg', false, true, 0),
  ('m-jus-53', 't-jus', 'Teh Tarik (Hangat)', 'Teh tarik hangat lembut manis gurih.', 6000, 'minuman', '/images/focus/m-jus-53.svg', false, true, 0),
  ('m-kopi-1', 't-kopi', 'Martabak Telur Ayam 1', 'Martabak telur ayam 1 butir digoreng renyah gurih lengkap dengan irisan daun bawang dan saus kuah cuko/acar.', 8000, 'makanan', '/images/martabak73/martabak.jpg', true, true, 0),
  ('m-kopi-2', 't-kopi', 'Martabak Telur Ayam 2', 'Martabak telur ayam isi 2 butir lebih tebal dan mengenyangkan, kulit krispi berbumbu gurih.', 10000, 'makanan', '/images/martabak73/martabak.jpg', true, true, 0),
  ('m-kopi-3', 't-kopi', 'Martabak Telur Bebek 1', 'Martabak telur bebek 1 butir dengan rasa lebih gurih legit dan isian daging berbumbu khas.', 9000, 'makanan', '/images/martabak73/martabak.jpg', false, true, 0),
  ('m-kopi-4', 't-kopi', 'Martabak Telur Bebek 2', 'Martabak spesial telur bebek 2 butir porsi mantap, renyah di luar lembut berbumbu di dalam.', 13000, 'makanan', '/images/martabak73/martabak.jpg', true, true, 0),
  ('m-kopi-5', 't-kopi', 'Martabak Sayur', 'Martabak telur gurih dengan isian sayuran segar melimpah (kol, wortel, daun bawang) digoreng keemasan.', 15000, 'makanan', '/images/martabak73/martabak.jpg', false, true, 0),
  ('m-kopi-6', 't-kopi', 'Martabak Takoyaki', 'Kreasi spesial martabak gurih berpadu topping saus takoyaki, mayones, dan taburan katsuobushi.', 15000, 'makanan', '/images/martabak73/martabak.jpg', false, true, 0),
  ('m-kopi-7', 't-kopi', 'Takoyaki Sosis (Isi 5)', '5 buah takoyaki lembut isi potongan sosis gurih dengan saus spesial, mayones, dan katsuobushi.', 8000, 'snack', '/images/martabak73/takoyaki.jpg', true, true, 0),
  ('m-kopi-8', 't-kopi', 'Takoyaki Bakso (Isi 5)', '5 buah takoyaki hangat isi bakso sapi kenyal lengkap dengan saus takoyaki gurih manis & mayo.', 8000, 'snack', '/images/martabak73/takoyaki.jpg', false, true, 0),
  ('m-kopi-9', 't-kopi', 'Takoyaki Crabstik (Isi 5)', '5 buah takoyaki hangat isi crabstick lembut berbalut saus manis gurih, mayones, dan bonito flakes.', 8000, 'snack', '/images/martabak73/takoyaki.jpg', false, true, 0),
  ('m-kopi-10', 't-kopi', 'Takoyaki Keju (Isi 5)', '5 buah takoyaki lembut isi keju lumer gurih dengan saus takoyaki dan mayones creamy.', 8000, 'snack', '/images/martabak73/takoyaki.jpg', true, true, 0),
  ('m-kopi-11', 't-kopi', 'Okonomiyaki Sosis', 'Pancake gurih ala Jepang berisi kol segar & sosis dengan siraman saus okonomiyaki, mayo, dan katsuobushi.', 10000, 'makanan', '/images/martabak73/okonomiyaki.jpg', true, true, 0),
  ('m-kopi-12', 't-kopi', 'Okonomiyaki Bakso', 'Okonomiyaki lembut tebal dengan topping bakso sapi, saus gurih manis, mayones, dan katsuobushi melimpah.', 10000, 'makanan', '/images/martabak73/okonomiyaki.jpg', false, true, 0),
  ('m-kopi-13', 't-kopi', 'Okonomiyaki Crabstik', 'Okonomiyaki hangat dengan potongan crabstick gurih, saus spesial, dan taburan katsuobushi wangi.', 10000, 'makanan', '/images/martabak73/okonomiyaki.jpg', false, true, 0),
  ('m-kopi-14', 't-kopi', 'Okonomiyaki Keju', 'Okonomiyaki bertekstur lembut dengan keju gurih lumer, saus okonomiyaki, dan mayones.', 10000, 'makanan', '/images/martabak73/okonomiyaki.jpg', false, true, 0)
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
  ELSE
    UPDATE public.tenants SET rating = 4.8 WHERE id = target_tenant;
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
DROP POLICY IF EXISTS "Allow delete reviews" ON public.reviews;
CREATE POLICY "Allow delete reviews" ON public.reviews FOR DELETE USING (true);

CREATE OR REPLACE FUNCTION public.admin_delete_review(p_review_id TEXT)
RETURNS TABLE (
  ok BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  DELETE FROM public.reviews WHERE id = p_review_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Ulasan tidak ditemukan di database.';
    RETURN;
  END IF;
  RETURN QUERY SELECT true, 'Ulasan berhasil dihapus.';
END;
$$;

-- 9. Fungsi RPC Manajemen User & Stan oleh Admin BLU (Tanpa mengekspos password_hash)
CREATE OR REPLACE FUNCTION public.admin_list_portal_users()
RETURNS TABLE (
  account_type TEXT,
  username TEXT,
  display_name TEXT,
  role TEXT,
  location_label TEXT,
  tenant_id TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    'cashier'::TEXT AS account_type,
    ca.username,
    ca.full_name AS display_name,
    ca.role,
    ca.counter AS location_label,
    NULL::TEXT AS tenant_id
  FROM public.cashier_accounts ca
  UNION ALL
  SELECT
    'tenant'::TEXT AS account_type,
    ta.username,
    t.name AS display_name,
    'stan'::TEXT AS role,
    t.location AS location_label,
    t.id AS tenant_id
  FROM public.tenant_accounts ta
  JOIN public.tenants t ON t.id = ta.tenant_id
  ORDER BY account_type, username;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_strong_password(p_password TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_password IS NOT NULL
    AND LENGTH(p_password) >= 8
    AND p_password !~ '[[:space:]]'
    AND p_password ~ '[A-Z]'
    AND p_password ~ '[a-z]'
    AND p_password ~ '[0-9]'
    AND p_password ~ '[^A-Za-z0-9[:space:]]';
$$;

CREATE OR REPLACE FUNCTION public.admin_create_cashier_user(
  p_username TEXT,
  p_password TEXT,
  p_full_name TEXT,
  p_role TEXT,
  p_counter TEXT
)
RETURNS TABLE (
  ok BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user TEXT := LOWER(TRIM(p_username));
  v_role TEXT := CASE WHEN p_role = 'admin_blu' THEN 'admin_blu' ELSE 'kasir' END;
  v_role_label TEXT := CASE WHEN p_role = 'admin_blu' THEN 'Admin Keuangan BLU' ELSE 'Kasir Sentral BLU' END;
BEGIN
  IF v_user = '' OR TRIM(p_full_name) = '' THEN
    RETURN QUERY SELECT false, 'Username dan nama lengkap wajib diisi.';
    RETURN;
  END IF;

  IF NOT public.is_strong_password(p_password) THEN
    RETURN QUERY SELECT false, 'Password minimal 8 karakter dengan huruf besar, huruf kecil, angka, dan simbol (tanpa spasi).';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM public.cashier_accounts WHERE LOWER(username) = v_user) THEN
    RETURN QUERY SELECT false, 'Username sudah terdaftar di akun kasir/admin.';
    RETURN;
  END IF;

  INSERT INTO public.cashier_accounts (username, password_hash, full_name, role, role_label, counter)
  VALUES (
    v_user,
    crypt(p_password, gen_salt('bf')),
    TRIM(p_full_name),
    v_role,
    v_role_label,
    COALESCE(NULLIF(TRIM(p_counter), ''), 'Kantor Pengelola SBC')
  );

  RETURN QUERY SELECT true, 'Akun petugas berhasil ditambahkan.';
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_tenant_with_account(
  p_tenant_id TEXT,
  p_tenant_name TEXT,
  p_category TEXT,
  p_location TEXT,
  p_avatar TEXT,
  p_queue_prefix TEXT,
  p_username TEXT,
  p_password TEXT
)
RETURNS TABLE (
  ok BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user TEXT := LOWER(TRIM(p_username));
  v_tid TEXT := LOWER(TRIM(p_tenant_id));
BEGIN
  IF v_tid = '' OR v_user = '' OR TRIM(p_tenant_name) = '' THEN
    RETURN QUERY SELECT false, 'Nama stan dan username wajib diisi.';
    RETURN;
  END IF;

  IF NOT public.is_strong_password(p_password) THEN
    RETURN QUERY SELECT false, 'Password minimal 8 karakter dengan huruf besar, huruf kecil, angka, dan simbol (tanpa spasi).';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM public.tenant_accounts WHERE LOWER(username) = v_user) THEN
    RETURN QUERY SELECT false, 'Username stan sudah dipakai akun lain.';
    RETURN;
  END IF;

  INSERT INTO public.tenants (id, name, category, location, rating, is_open, avatar, queue_prefix)
  VALUES (
    v_tid,
    TRIM(p_tenant_name),
    COALESCE(NULLIF(TRIM(p_category), ''), 'Kuliner Kampus'),
    COALESCE(NULLIF(TRIM(p_location), ''), 'Stan Baru SBC'),
    4.8,
    true,
    COALESCE(NULLIF(TRIM(p_avatar), ''), '🍽️'),
    COALESCE(NULLIF(UPPER(LEFT(TRIM(p_queue_prefix), 2)), ''), 'E')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.tenant_accounts (tenant_id, username, password_hash)
  VALUES (v_tid, v_user, crypt(p_password, gen_salt('bf')))
  ON CONFLICT (tenant_id) DO UPDATE
  SET username = EXCLUDED.username,
      password_hash = EXCLUDED.password_hash;

  RETURN QUERY SELECT true, 'Stan & akun dapur berhasil ditambahkan.';
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reset_user_password(
  p_account_type TEXT,
  p_username TEXT,
  p_new_password TEXT
)
RETURNS TABLE (
  ok BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user TEXT := LOWER(TRIM(p_username));
BEGIN
  IF v_user = '' THEN
    RETURN QUERY SELECT false, 'Username akun wajib diisi.';
    RETURN;
  END IF;

  IF NOT public.is_strong_password(p_new_password) THEN
    RETURN QUERY SELECT false, 'Password baru minimal 8 karakter dengan huruf besar, huruf kecil, angka, dan simbol (tanpa spasi).';
    RETURN;
  END IF;

  IF p_account_type = 'cashier' THEN
    UPDATE public.cashier_accounts
    SET password_hash = crypt(p_new_password, gen_salt('bf'))
    WHERE LOWER(username) = v_user;
    IF NOT FOUND THEN
      RETURN QUERY SELECT false, 'Akun kasir/admin tidak ditemukan.';
      RETURN;
    END IF;
  ELSE
    UPDATE public.tenant_accounts
    SET password_hash = crypt(p_new_password, gen_salt('bf'))
    WHERE LOWER(username) = v_user;
    IF NOT FOUND THEN
      RETURN QUERY SELECT false, 'Akun stan tidak ditemukan.';
      RETURN;
    END IF;
  END IF;

  RETURN QUERY SELECT true, 'Password berhasil diperbarui.';
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_cashier_user(
  p_username TEXT,
  p_actor_username TEXT
)
RETURNS TABLE (
  ok BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user TEXT := LOWER(TRIM(p_username));
  v_actor TEXT := LOWER(TRIM(p_actor_username));
  v_target_role TEXT;
  v_admin_count INTEGER;
BEGIN
  IF v_user = v_actor THEN
    RETURN QUERY SELECT false, 'Tidak dapat menghapus akun yang sedang dipakai login.';
    RETURN;
  END IF;

  SELECT role INTO v_target_role
  FROM public.cashier_accounts
  WHERE LOWER(username) = v_user;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Akun petugas tidak ditemukan.';
    RETURN;
  END IF;

  IF v_target_role = 'admin_blu' THEN
    SELECT COUNT(*) INTO v_admin_count FROM public.cashier_accounts WHERE role = 'admin_blu';
    IF v_admin_count <= 1 THEN
      RETURN QUERY SELECT false, 'Minimal harus tersisa 1 akun Admin BLU.';
      RETURN;
    END IF;
  END IF;

  DELETE FROM public.cashier_accounts WHERE LOWER(username) = v_user;
  RETURN QUERY SELECT true, 'Akun petugas berhasil dihapus.';
END;
$$;

-- 10. Pengaturan Sentral BLU (Bagi hasil & konfigurasi lintas perangkat)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (key, value)
VALUES ('blu_fee_percent', '10')
ON CONFLICT (key) DO NOTHING;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.app_settings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read app_settings" ON public.app_settings;
CREATE POLICY "Public read app_settings" ON public.app_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow insert app_settings" ON public.app_settings;
CREATE POLICY "Allow insert app_settings" ON public.app_settings FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow update app_settings" ON public.app_settings;
CREATE POLICY "Allow update app_settings" ON public.app_settings FOR UPDATE USING (true) WITH CHECK (true);




