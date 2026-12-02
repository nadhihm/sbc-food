import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

interface CashierProfile {
  username: string;
  password: string;
  fullName: string;
  role: 'kasir' | 'admin_blu';
  roleLabel: string;
  counter: string;
}

const SERVER_CASHIER_ACCOUNTS: CashierProfile[] = [
  {
    username: 'kasir01',
    password: process.env.CASHIER_01_PASSWORD || 'KasirSBC#2026',
    fullName: 'Petugas Kasir Loket 1',
    role: 'kasir',
    roleLabel: 'Kasir Sentral BLU',
    counter: 'Loket Sentral 01',
  },
  {
    username: 'adminblu',
    password: process.env.ADMIN_BLU_PASSWORD || 'AdminBLU#2026',
    fullName: 'Pengelola Sentra BLU',
    role: 'admin_blu',
    roleLabel: 'Admin Keuangan BLU',
    counter: 'Kantor Pengelola SBC',
  },
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password.trim()) {
      return NextResponse.json(
        { ok: false, message: 'Username dan password kasir wajib diisi.' },
        { status: 400 }
      );
    }

    if (['kantin3d', 'pempek', 'jus', 'kopi'].includes(username)) {
      return NextResponse.json(
        { ok: false, message: 'Akun stan tidak berwenang mengakses portal kasir. Gunakan halaman /stan.' },
        { status: 403 }
      );
    }

    if (supabase) {
      const { data, error } = await supabase.rpc('verify_cashier_login', {
        p_username: username,
        p_password: password,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        const row = data[0];
        return NextResponse.json({
          ok: true,
          user: {
            username: row.username,
            fullName: row.full_name,
            role: row.role,
            roleLabel: row.role_label,
            counter: row.counter,
          },
        });
      }
    }

    const matched = SERVER_CASHIER_ACCOUNTS.find(
      (acc) => acc.username === username && acc.password === password
    );

    if (!matched) {
      return NextResponse.json(
        { ok: false, message: 'Username atau password kasir/BLU tidak sesuai. Akses ditolak.' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      ok: true,
      user: {
        username: matched.username,
        fullName: matched.fullName,
        role: matched.role,
        roleLabel: matched.roleLabel,
        counter: matched.counter,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Terjadi kesalahan saat memproses login.' },
      { status: 500 }
    );
  }
}
