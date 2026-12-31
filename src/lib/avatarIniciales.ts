/**
 * Avatar de iniciales, generado AQUÍ.
 *
 * WHY: hasta ahora salía de `ui-avatars.com`, enlazado en caliente desde ~40
 * sitios. Tres problemas, y el tercero es el que de verdad importa:
 *
 * 1. Es el mismo patrón que el modelo VRM de pixiv y que el respaldo de
 *    Unsplash de `AppImage`: el día que ese servidor deje de responder, media
 *    web se queda sin avatares y no avisa nadie.
 * 2. Cada llamada llevaba un color distinto (#EC4899, #7C3AED, #F97316,
 *    #8B5CF6, #E11D48…), ninguno de la marca. El rosa real es #D91177.
 * 3. **La app Android lleva `dist/` dentro del APK**, así que cada avatar sin
 *    foto era una petición a internet para dibujar dos letras. Sin red, o con
 *    red mala, no se pintan.
 *
 * Esto devuelve un `data:` URI, así que no hay petición ninguna.
 *
 * La tipografía va con la familia del sistema a propósito: un SVG cargado
 * dentro de un `<img>` es un documento aislado y NO ve las fuentes de la
 * página, así que pedir Montserrat aquí daría igual.
 */

const BRAND = '#D91177';
const BRAND_2 = '#C026D3';

/** Hasta dos iniciales, sin tildes ni emojis. */
export function iniciales(nombre?: string | null): string {
  const limpio = (nombre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .trim();
  if (!limpio) return 'BN';
  let partes = limpio.split(/\s+/).filter(Boolean);
  // Las conjunciones de una letra ("Daniel y Desirée") daban "DY" en vez de
  // "DD". Solo se descartan si queda algo con lo que formar las iniciales.
  const sinNexos = partes.filter((p) => p.length > 1);
  if (sinNexos.length >= 2) partes = sinNexos;
  const dos = partes.length > 1 ? partes[0][0] + partes[1][0] : partes[0].slice(0, 2);
  return dos.toUpperCase();
}

interface Opciones {
  size?: number;
  /** `true` recorta en círculo dentro del propio SVG. Normalmente no hace
   *  falta: quien lo pinta ya suele llevar `rounded-full`. */
  redondo?: boolean;
}

export function avatarIniciales(nombre?: string | null, opts: Opciones = {}): string {
  const { size = 200, redondo = false } = opts;
  const txt = iniciales(nombre);
  // Dos letras caben holgadas al 40% del lado; una sola puede ir más grande.
  const fuente = Math.round(size * (txt.length > 1 ? 0.4 : 0.52));
  const forma = redondo
    ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="url(#g)"/>`
    : `<rect width="${size}" height="${size}" fill="url(#g)"/>`;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${BRAND}"/><stop offset="1" stop-color="${BRAND_2}"/>` +
    `</linearGradient></defs>` +
    forma +
    `<text x="50%" y="50%" dy=".35em" text-anchor="middle" fill="#ffffff" ` +
    `font-family="system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif" ` +
    `font-size="${fuente}" font-weight="700" letter-spacing="1">${txt}</text>` +
    `</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default avatarIniciales;
