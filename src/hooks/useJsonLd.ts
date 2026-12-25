import { useEffect } from 'react';

/**
 * Inyecta un bloque JSON-LD por ruta y lo retira al salir.
 *
 * WHY: el `index.html` sólo lleva el JSON-LD del sitio (Organization/WebSite).
 * Google necesita datos estructurados *de la entidad* para dar resultados
 * enriquecidos — la tarjeta de un local con su dirección y valoración, o un
 * evento con su fecha. Sin esto, una ficha compite como texto plano.
 *
 * Se retira en la limpieza porque es una SPA: si no, al navegar de un local a
 * otro se acumularían bloques y Google leería datos de una página que ya no se
 * está viendo.
 */
export function useJsonLd(data: Record<string, any> | null | undefined) {
  const serializado = data ? JSON.stringify(data) : '';
  useEffect(() => {
    if (!serializado) return;
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.dataset.bnEntidad = '1';
    // `</script>` dentro de una cadena cerraría la etiqueta antes de tiempo:
    // el nombre de un local lo escribe un administrador, así que no es imposible.
    el.textContent = serializado.replace(/<\//g, '<\\/');
    document.head.appendChild(el);
    return () => { el.remove(); };
  }, [serializado]);
}

/** Migas de pan: Google las pinta en lugar de la URL cruda en el resultado. */
export function breadcrumb(items: { nombre: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.nombre,
      item: it.url,
    })),
  };
}
