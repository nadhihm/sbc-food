import type { Metadata, Viewport } from 'next';
import './globals.css';
import { CartProvider } from '@/context/CartContext';

export const metadata: Metadata = {
  title: 'Sentra SBC Food - Smart Foodcourt Multi-Tenant',
  description: 'Platform Pemesanan dan Kasir Terpadu SBC Food UIN Raden Fatah Palembang',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-dvh flex flex-col bg-slate-50 text-slate-900 font-sans overflow-x-hidden">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
