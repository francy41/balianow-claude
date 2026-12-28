import { useEffect } from 'react';

interface SeoInput { title?: string; description?: string; path?: string; image?: string; noindex?: boolean }
const BASE = 'https://www.bailanow.com';

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/**
 * SEO por página en el SPA: actualiza <title>, description, canonical y OG/Twitter
 * al cambiar de ruta. Google renderiza JS, así que esto mejora el indexado de cada
 * landing (páginas de ciudad, captación de partner, etc.).
 */
export function useSeo({ title, description, path, image, noindex }: SeoInput) {
  useEffect(() => {
    // `noindex` para fichas que ya no existen. Sin esto, la URL de un local
    // oculto devuelve 200 con el título Y el canonical de la PORTADA (el HTML
    // de respaldo del SPA), o sea que le decimos a Google "esta página es en
    // realidad la portada". Eso es exactamente lo que Search Console informaba
    // como "Página alternativa con etiqueta canónica adecuada".
    // Hay 73 locales ocultos, así que no es un caso raro.
    // Se QUITA la etiqueta al navegar a una página válida: en un SPA el <head>
    // persiste, y un `noindex` que se queda pegado despublicaría la siguiente.
    let robots = document.head.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (noindex) {
      if (!robots) { robots = document.createElement('meta'); robots.setAttribute('name', 'robots'); document.head.appendChild(robots); }
      robots.setAttribute('content', 'noindex');
    } else if (robots) {
      robots.remove();
    }
    if (title) { document.title = title; setMeta('property', 'og:title', title); setMeta('name', 'twitter:title', title); }
    if (description) { setMeta('name', 'description', description); setMeta('property', 'og:description', description); setMeta('name', 'twitter:description', description); }
    const url = BASE + (path ?? (typeof location !== 'undefined' ? location.pathname : ''));
    setMeta('property', 'og:url', url);
    let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = url;
    if (image) { setMeta('property', 'og:image', image); setMeta('name', 'twitter:image', image); }
  }, [title, description, path, image, noindex]);
}
