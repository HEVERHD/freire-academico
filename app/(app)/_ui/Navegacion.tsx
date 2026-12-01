'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface ItemNav {
  href: string;
  texto: string;
}

export function Navegacion({ items }: { items: ItemNav[] }) {
  const ruta = usePathname();
  return (
    <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Secciones">
      {items.map((i) => {
        const activo = ruta === i.href || ruta.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            data-tour={`nav-${i.href}`}
            aria-current={activo ? 'page' : undefined}
            className={`border-b-2 px-3 py-3 text-sm font-semibold whitespace-nowrap transition ${
              activo ? 'border-marca-600 text-marca-700' : 'border-transparent text-carbon-600 hover:border-carbon-300 hover:text-carbon-900'
            }`}
          >
            {i.texto}
          </Link>
        );
      })}
    </nav>
  );
}
