import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import { RegistrarSW } from './RegistrarSW.tsx';

export const metadata: Metadata = {
  title: 'Plataforma académica · Centro de Enseñanza Freire',
  robots: { index: false, follow: false },
  applicationName: 'Freire',
  appleWebApp: { capable: true, title: 'Freire', statusBarStyle: 'default' },
  icons: { icon: '/icon.png', apple: '/marca/icono-180.png' },
};

export const viewport: Viewport = {
  themeColor: '#DB161E',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers(); // render dinámico: Next aplica el nonce de la CSP a sus scripts
  return (
    <html lang="es">
      <body className="min-h-dvh">
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
