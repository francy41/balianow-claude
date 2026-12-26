import { supabase } from './supabase';

/**
 * Canjea el vale de una impresión de anuncio de BailaNow TV.
 *
 * WHY un vale y no un simple "apunta una impresión": la función anterior
 * insertaba en `tv_ad_impressions` sin comprobar nada y estaba concedida a
 * `anon`, así que cualquiera podía inflarla en un bucle desde fuera. Y el
 * número de filas de esa tabla ES lo que cobra cada creador del reparto de
 * publicidad, así que eso era dinero.
 *
 * Ahora el servidor emite el vale (`tv_ad_nonce`) cuando se elige el anuncio y
 * aquí se canjea cuando el anuncio ha EMPEZADO A VERSE. Antes se apuntaba al
 * elegirlo, de modo que contaba aunque no llegara a mostrarse.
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

/** Pide al servidor el vale para este anuncio en este título. */
export async function pedirValeImpresion(titleId: string, adId: string): Promise<string | null> {
  try {
    const { data } = await supabase.rpc('tv_ad_nonce', { p_title_id: titleId, p_ad_id: adId });
    return (data as string | null) ?? null;
  } catch {
    return null;
  }
}
