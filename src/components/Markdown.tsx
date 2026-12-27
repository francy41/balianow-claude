import React from 'react';
import { Link } from 'react-router-dom';

// Renderizador de markdown propio, a propósito.
//
// WHY no una librería + sanitizador: esto genera ELEMENTOS DE REACT, nunca
// `dangerouslySetInnerHTML`. El cuerpo de un artículo sale de la base de
// datos, así que cualquier camino que inyecte HTML en crudo es una vía de XSS
// que hay que acordarse de sanear. Aquí no hay nada que sanear porque no se
// inyecta HTML: un `<script>` escrito en el artículo sale como texto.
//
// Admite lo que un artículo necesita: ## y ###, párrafos, listas, citas,
// imágenes, tablas simples, negrita, cursiva, código y enlaces. Los enlaces
// internos usan <Link> para no recargar la página entera.

type Trozo = { tipo: 'texto' | 'negrita' | 'cursiva' | 'codigo' | 'enlace'; valor: string; href?: string };

function partirLinea(texto: string): Trozo[] {
  const trozos: Trozo[] = [];
  // Un solo recorrido con alternativas, para que no se pisen entre sí.
  const re = /(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\*([^*]+)\*)/g;
  let i = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    if (m.index > i) trozos.push({ tipo: 'texto', valor: texto.slice(i, m.index) });
    if (m[1]) trozos.push({ tipo: 'enlace', valor: m[2], href: m[3] });
    else if (m[4]) trozos.push({ tipo: 'negrita', valor: m[5] });
    else if (m[6]) trozos.push({ tipo: 'codigo', valor: m[7] });
    else if (m[8]) trozos.push({ tipo: 'cursiva', valor: m[9] });
    i = m.index + m[0].length;
  }
  if (i < texto.length) trozos.push({ tipo: 'texto', valor: texto.slice(i) });
  return trozos;
}

function Linea({ texto }: { texto: string }) {
  return (
    <>
      {partirLinea(texto).map((t, i) => {
        // El contenido de negrita y cursiva se vuelve a analizar: si no, un
        // `**[texto](/ruta)**` se queda en texto literal con los corchetes a la
        // vista, porque `[^*]+` se traga el enlace entero. Pasó en producción.
        if (t.tipo === 'negrita') return <strong key={i} className="font-bold text-gray-900"><Linea texto={t.valor} /></strong>;
        if (t.tipo === 'cursiva') return <em key={i}><Linea texto={t.valor} /></em>;
        if (t.tipo === 'codigo') return <code key={i} className="px-1 py-0.5 rounded bg-gray-100 text-sm">{t.valor}</code>;
        if (t.tipo === 'enlace') {
          const href = t.href || '';
          // Solo http(s), mailto y rutas internas. Un `javascript:` escrito en
          // el artículo se queda en texto plano.
          const interno = href.startsWith('/');
          const seguro = interno || /^(https?:|mailto:|#)/i.test(href);
          if (!seguro) return <span key={i}>{t.valor}</span>;
          if (interno) return <Link key={i} to={href} className="text-brand font-semibold hover:underline">{t.valor}</Link>;
          return (
            <a key={i} href={href} target="_blank" rel="noopener noreferrer nofollow"
               className="text-brand font-semibold hover:underline">{t.valor}</a>
          );
        }
        return <React.Fragment key={i}>{t.valor}</React.Fragment>;
      })}
    </>
  );
}

export default function Markdown({ texto }: { texto: string }) {
  const lineas = (texto || '').replace(/\r\n/g, '\n').split('\n');
  const salida: React.ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lineas.length) {
    const l = lineas[i];

    if (!l.trim()) { i++; continue; }

    if (l.startsWith('### ')) {
      salida.push(<h3 key={k++} className="text-xl font-display font-black text-gray-900 mt-8 mb-3"><Linea texto={l.slice(4)} /></h3>);
      i++; continue;
    }
    if (l.startsWith('## ')) {
      salida.push(<h2 key={k++} className="text-2xl font-display font-black text-gray-900 mt-10 mb-4"><Linea texto={l.slice(3)} /></h2>);
      i++; continue;
    }
    if (l.startsWith('# ')) {
      salida.push(<h2 key={k++} className="text-3xl font-display font-black text-gray-900 mt-10 mb-4"><Linea texto={l.slice(2)} /></h2>);
      i++; continue;
    }

    // Imagen suelta
    const img = l.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (img && /^(https?:|\/)/i.test(img[2])) {
      salida.push(
        <figure key={k++} className="my-6">
          <img src={img[2]} alt={img[1]} loading="lazy" className="w-full rounded-xl" />
          {img[1] && <figcaption className="text-xs text-gray-500 mt-2 text-center">{img[1]}</figcaption>}
        </figure>,
      );
      i++; continue;
    }

    if (l.startsWith('> ')) {
      const cita: string[] = [];
      while (i < lineas.length && lineas[i].startsWith('> ')) { cita.push(lineas[i].slice(2)); i++; }
      salida.push(
        <blockquote key={k++} className="my-6 pl-4 border-l-4 border-brand/40 text-gray-700 italic">
          <Linea texto={cita.join(' ')} />
        </blockquote>,
      );
      continue;
    }

    if (/^\s*[-*]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lineas.length && /^\s*[-*]\s+/.test(lineas[i])) {
        items.push(lineas[i].replace(/^\s*[-*]\s+/, '')); i++;
      }
      salida.push(
        <ul key={k++} className="my-4 space-y-2 list-disc pl-5 text-gray-700">
          {items.map((it, n) => <li key={n}><Linea texto={it} /></li>)}
        </ul>,
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(l)) {
      const items: string[] = [];
      while (i < lineas.length && /^\s*\d+\.\s+/.test(lineas[i])) {
        items.push(lineas[i].replace(/^\s*\d+\.\s+/, '')); i++;
      }
      salida.push(
        <ol key={k++} className="my-4 space-y-2 list-decimal pl-5 text-gray-700">
          {items.map((it, n) => <li key={n}><Linea texto={it} /></li>)}
        </ol>,
      );
      continue;
    }

    if (/^---+$/.test(l.trim())) {
      salida.push(<hr key={k++} className="my-8 border-gray-200" />);
      i++; continue;
    }

    // Párrafo: junta líneas hasta la siguiente en blanco o marca.
    const parrafo: string[] = [];
    while (i < lineas.length && lineas[i].trim() &&
           !/^(#{1,3}\s|>\s|\s*[-*]\s|\s*\d+\.\s|---+$|!\[)/.test(lineas[i])) {
      parrafo.push(lineas[i]); i++;
    }
    if (parrafo.length) {
      salida.push(
        <p key={k++} className="my-4 text-gray-700 leading-relaxed">
          <Linea texto={parrafo.join(' ')} />
        </p>,
      );
    } else { i++; }
  }

  return <>{salida}</>;
}
