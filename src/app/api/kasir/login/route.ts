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

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;
const failedLoginStore = new Map<string, { count: number; lockUntil: number }>();

function getClientKey(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  return (forwarded?.split(',')[0]?.trim() || realIp || 'local').toLowerCase();
}

export async function POST(req: NextRequest) {
  try {
    const clientKey = getClientKey(req);
    const now = Date.now();
    const record = failedLoginStore.get(clientKey);
    if (record && now < record.lockUntil) {
      const waitSecs = Math.ceil((record.lockUntil - now) / 1000);
      return NextResponse.json(
        {
          ok: false,
          message: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${waitSecs} detik.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password.trim()) {
      return NextResponse.json(
        { ok: false, message: 'Username dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const recordFailure = () => {
      const prev = failedLoginStore.get(clientKey);
      const nextCount = (prev && now >= prev.lockUntil ? 0 : prev?.count || 0) + 1;
      if (nextCount >= MAX_FAILED_ATTEMPTS) {
        failedLoginStore.set(clientKey, { count: 0, lockUntil: now + LOCKOUT_MS });
      } else {
        failedLoginStore.set(clientKey, { count: nextCount, lockUntil: 0 });
      }
    };

    if (supabase) {
      const { data, error } = await supabase.rpc('verify_cashier_login', {
        p_username: username,
        p_password: password,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        const row = data[0];
        failedLoginStore.delete(clientKey);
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
      recordFailure();
      return NextResponse.json(
        { ok: false, message: 'Username atau password tidak sesuai. Akses ditolak.' },
        { status: 401 }
      );
    }

    failedLoginStore.delete(clientKey);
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
