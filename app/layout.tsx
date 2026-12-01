import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Plataforma académica · Centro de Enseñanza Freire',
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers(); // render dinámico: Next aplica el nonce de la CSP a sus scripts
  return (
    <html lang="es">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
