import { supabase } from './supabase';

// Capa de datos de los puntos del match. Todo pasa por funciones RPC
// `security definer`: el cliente nunca decide cuánto cuesta algo ni cuántos
// puntos vale una consumición. Si alguien llama a la API a mano, se topa con
// las mismas comprobaciones.

export interface SaldoPuntos {
  saldo: number;
  de_regalo: number;
  comprados: number;
  regalo_expira: string | null;
}

export interface PackPuntos {
  pack_id: string;
  nombre: string;
  precio: number;
  currency: string;
  puntos: number;
  bonus_texto: string | null;
}

export interface MovimientoPuntos {
  id: number;
  delta: number;
  motivo: string;
  origen: string;
  creado_at: string;
}

export interface MatchPantalla {
  id: string;
  anonimo: boolean;
  nombre_a: string | null;
  nombre_b: string | null;
  creado_at: string;
}

export async function cargarSaldo(): Promise<SaldoPuntos> {
  const { data, error } = await supabase.rpc('mis_puntos');
  if (error) throw error;
  const fila = Array.isArray(data) ? data[0] : data;
  return fila ?? { saldo: 0, de_regalo: 0, comprados: 0, regalo_expira: null };
}

export async function cargarPacks(): Promise<PackPuntos[]> {
  const { data, error } = await supabase
    .from('puntos_packs')
    .select('pack_id, nombre, precio, currency, puntos, bonus_texto')
    .eq('activo', true)
    .order('orden');
  if (error) throw error;
  return (data ?? []) as PackPuntos[];
}

export async function cargarMovimientos(limite = 30): Promise<MovimientoPuntos[]> {
  const { data, error } = await supabase
    .from('match_puntos_mov')
    .select('id, delta, motivo, origen, creado_at')
    .order('creado_at', { ascending: false })
    .limit(limite);
  if (error) throw error;
  return (data ?? []) as MovimientoPuntos[];
}

/** Lo que le cuesta a quien llama dar like a esa persona AHORA. Cerrar un
 *  match siempre vale 0; el precio sube con los likes sueltos de la noche. */
export async function costeDelLike(destino: string): Promise<number> {
  const { data, error } = await supabase.rpc('coste_like', { p_destino: destino });
  if (error) throw error;
  return Number(data ?? 0);
}

export interface ResultadoLike {
  ya_dado: boolean;
  coste: number;
  match: boolean;
  evento: string | null;
}

export async function darLikeEnLocal(destino: string, venueId: string): Promise<ResultadoLike> {
  const { data, error } = await supabase.rpc('dar_like_local', {
    p_destino: destino,
    p_venue: venueId,
  });
  if (error) throw error;
  return data as ResultadoLike;
}

/** Abre el QR que el cliente enseña en la barra. Caduca en 30 s a propósito:
 *  una captura de pantalla reenviada por WhatsApp no sirve de nada. */
export async function abrirQrRecarga(venueId: string): Promise<{ nonce: string; expira: string }> {
  const { data, error } = await supabase.rpc('abrir_qr_recarga', { p_venue: venueId });
  if (error) throw error;
  const fila = Array.isArray(data) ? data[0] : data;
  return { nonce: fila.qr_nonce, expira: fila.qr_expira };
}

/** Lo llama el personal del local tras escanear. El importe va en céntimos. */
export async function canjearQrRecarga(nonce: string, importeCents: number) {
  const { data, error } = await supabase.rpc('canjear_qr_recarga', {
    p_nonce: nonce,
    p_importe_cents: importeCents,
  });
  if (error) throw error;
  return data as { puntos: number; saldo: number; usuario: string };
}

export async function canjearVale(codigo: string) {
  const { data, error } = await supabase.rpc('canjear_vale', { p_codigo: codigo });
  if (error) throw error;
  return data as { puntos: number; saldo: number };
}

/** Abre el checkout de Stripe para un pack. Devuelve la URL a la que mandar
 *  al navegador, o null si Stripe todavía no está configurado. El precio y
 *  los puntos los decide el servidor leyendo `puntos_packs`: aquí solo viaja
 *  QUÉ pack se quiere. Los puntos los acredita el webhook, no esta llamada. */
export async function recargarConTarjeta(packId: string): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('create-points-checkout', {
    body: { packId },
  });
  if (error) throw error;
  if (data?.notConfigured) return null;
  if (data?.error) throw new Error(data.error);
  if (!data?.url) throw new Error('Stripe no devolvió una URL de pago');
  return data.url as string;
}

export async function consentirPantalla(evento: string, si: boolean) {
  const { error } = await supabase.rpc('consentir_pantalla', { p_evento: evento, p_si: si });
  if (error) throw error;
}

export async function retirarDePantalla(evento: string) {
  const { error } = await supabase.rpc('retirar_de_pantalla', { p_evento: evento });
  if (error) throw error;
}

export async function matchesParaPantalla(venueId: string): Promise<MatchPantalla[]> {
  const { data, error } = await supabase.rpc('matches_para_pantalla', { p_venue: venueId });
  if (error) throw error;
  return (data ?? []) as MatchPantalla[];
}

/** ¿Trabaja esta persona en ese local y puede acreditar puntos? */
export async function esPersonalDe(venueId: string): Promise<boolean> {
  const { data } = await supabase
    .from('local_personal')
    .select('id')
    .eq('venue_id', venueId)
    .eq('activo', true)
    .maybeSingle();
  return !!data;
}

export async function emitirVales(venueId: string, cantidad: number, puntos: number, horas = 3) {
  const { data, error } = await supabase.rpc('emitir_vales', {
    p_venue: venueId,
    p_cantidad: cantidad,
    p_puntos: puntos,
    p_horas: horas,
  });
  if (error) throw error;
  return ((data ?? []) as { codigo: string }[]).map((f) => f.codigo);
}
