import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { headers } from 'next/headers';
import './globals.css';
import { RegistrarSW } from './RegistrarSW.tsx';
import { ModalCarga } from './_ui/Carga.tsx';

// Tipografía servida desde el propio sitio (next/font la descarga al compilar): no rompe la CSP.
const fuente = Plus_Jakarta_Sans({ subsets: ['latin', 'latin-ext'], variable: '--fuente-marca', display: 'swap' });

const DESCRIPCION = 'Notas, asistencia, boletines, comunicados y pagos del Centro de Enseñanza Freire, en un solo lugar.';

export const metadata: Metadata = {
  // Origen público para que la vista previa al compartir (Open Graph) use URLs absolutas.
  metadataBase: process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL) : undefined,
  title: 'Plataforma académica · Centro de Enseñanza Freire',
  description: DESCRIPCION,
  openGraph: {
    type: 'website',
    locale: 'es_CO',
    siteName: 'Centro de Enseñanza Freire',
    title: 'Plataforma académica · Centro de Enseñanza Freire',
    description: DESCRIPCION,
  },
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
    <html lang="es" className={fuente.variable}>
      <body className="min-h-dvh">
        {children}
        <ModalCarga />
        <RegistrarSW />
      </body>
    </html>
  );
}
