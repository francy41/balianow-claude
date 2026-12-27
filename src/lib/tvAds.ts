import { supabase } from './supabase';

/**
 * Capa de cliente de los anuncios. El navegador ya NO elige qué anuncio se ve
 * ni puede leer la tabla de campañas: pide uno y el servidor decide.
 *
 * WHY: hasta el 27/12/2026 el cliente leía `video_ads` entera y sorteaba él
 * mismo, así que respetar los pesos era voluntario y se podían dirigir todas
 * las impresiones a un único anunciante o creador. Y la tabla publicaba el
 * ritmo de cada campaña (`weight`, `starts`, `ends`) y sus contadores, que son
 * los números que se le facturan a un anunciante.
 */

export interface AnuncioServido {
  id: string;
  title: string;
  advertiser: string | null;
  provider: string;
  video_url: string | null;
  poster_url: string | null;
  vast_tag_url: string | null;
  click_url: string | null;
  skip_after: number;
}

export interface Servido {
  anuncio: AnuncioServido | null;
  vale: string | null;
  /** 'sin_anuncios' | 'sin_inventario' | 'tope' | … — solo para depurar. */
  motivo?: string;
}

const NADA: Servido = { anuncio: null, vale: null };

/**
 * Pide un anuncio al servidor.
 *
 * - `tv`: hace falta el id del título, porque de ahí sale a qué creador se le
 *   atribuye el reparto.
 * - `web`: hace falta la categoría de la ruta (solo segmenta; no decide pagos).
 *
 * Nunca lanza: si falla, se devuelve "no hay anuncio" y la reproducción sigue.
 * Un anuncio perdido es preferible a un reproductor roto.
 */
export async function servirAnuncio(
  superficie: 'tv' | 'web',
  opciones: { titleId?: string; categoria?: string } = {},
): Promise<Servido> {
  try {
    const { data, error } = await supabase.rpc('tv_servir_anuncio', {
      p_superficie: superficie,
      p_title_id: opciones.titleId ?? null,
      p_categoria: opciones.categoria ?? null,
    });
    if (error || !data) return NADA;
    const r = data as { anuncio: AnuncioServido | null; vale?: string; motivo?: string };
    if (!r.anuncio) return { anuncio: null, vale: null, motivo: r.motivo };
    return { anuncio: r.anuncio, vale: r.vale ?? null };
  } catch {
    return NADA;
  }
}

/**
 * Apunta un evento del anuncio (impression / complete / click / skip).
 *
 * WHY va el vale y no el id del anuncio: esos cuatro contadores de `video_ads`
 * son lo que se le facturaría a un anunciante, y antes cualquiera podía
 * subirlos en bucle con solo el id, que además era público. Ahora el servidor
 * apunta cada evento UNA vez por vale, así que los contadores no pueden pasar
 * del número de anuncios que ha servido de verdad.
 */
export function registrarEvento(vale: string | null | undefined, evento: string): void {
  if (!vale) return;
  supabase.rpc('track_video_ad', { p_vale: vale, p_event: evento }).then(() => {}, () => {});
}

/**
 * Canjea el vale de una impresión: es lo que cuenta para el reparto al creador.
 *
 * Va aparte de `registrarEvento` a propósito: son dos libros distintos. Este
 * alimenta `tv_ad_impressions`, que es de donde sale lo que cobra cada creador;
 * el otro alimenta los contadores que ve el anunciante. Los anuncios de la web
 * solo tocan el segundo, porque no cuelgan del vídeo de ningún creador.
 *
 * Se canjea cuando el anuncio ha EMPEZADO A VERSE, no al elegirlo: antes se
 * apuntaba al elegirlo y contaba aunque no llegara a mostrarse.
 */
export async function canjearImpresion(vale: string | null | undefined): Promise<void> {
  if (!vale) return;
  try {
    const { data } = await supabase.rpc('record_tv_ad_impression', { p_nonce: vale });
    if (data !== false) return;

    // El vale exige 1 s de vida para que no valga pedirlo y canjearlo en la
    // misma petición. Si el anuncio arrancó muy rápido se reintenta una vez;
    // el canje es de un solo uso, así que repetir no puede duplicar la fila.
    setTimeout(() => {
      supabase.rpc('record_tv_ad_impression', { p_nonce: vale }).then(() => {}, () => {});
    }, 1500);
  } catch {
    /* una impresión perdida no debe romper la reproducción */
  }
}
