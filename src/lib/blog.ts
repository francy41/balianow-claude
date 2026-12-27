import { supabase } from './supabase';

// Capa de datos del blog. Lo que el público puede leer lo decide el RLS de
// Postgres (`blog_publico`), no esta capa: un borrador no sale de la base de
// datos aunque alguien llame a la API a mano.

export type BlogCategoria = {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  emoji: string | null;
  orden: number;
  seo_title: string | null;
  seo_description: string | null;
};

export type BlogArticulo = {
  id: string;
  slug: string;
  categoria_id: string | null;
  titulo: string;
  extracto: string | null;
  cuerpo: string;
  autor_id: string | null;
  autor_nombre: string | null;
  estado: 'borrador' | 'revision' | 'aprobado' | 'programado' | 'publicado' | 'archivado';
  publicado_en: string | null;
  imagen_url: string | null;
  imagen_alt: string | null;
  seo_title: string | null;
  seo_description: string | null;
  canonical: string | null;
  og_image: string | null;
  palabra_clave: string | null;
  palabras_secundarias: string[];
  ciudad: string | null;
  pais: string | null;
  estilo: string | null;
  idioma: string;
  destacado: boolean;
  lectura_min: number | null;
  vistas: number;
  created_at: string;
  updated_at: string;
};

const CAMPOS_LISTA =
  'id,slug,categoria_id,titulo,extracto,autor_nombre,estado,publicado_en,imagen_url,imagen_alt,ciudad,estilo,destacado,lectura_min';

export async function listarCategorias(): Promise<BlogCategoria[]> {
  const { data, error } = await supabase
    .from('blog_categories')
    .select('id,slug,nombre,descripcion,emoji,orden,seo_title,seo_description')
    .eq('activa', true)
    .order('orden');
  if (error) throw error;
  return (data || []) as BlogCategoria[];
}

export async function listarArticulos(opts: {
  categoria?: string;
  ciudad?: string;
  estilo?: string;
  buscar?: string;
  limite?: number;
  desde?: number;
} = {}): Promise<{ articulos: BlogArticulo[]; total: number }> {
  const { limite = 12, desde = 0 } = opts;
  let q = supabase
    .from('blog_posts')
    .select(CAMPOS_LISTA, { count: 'exact' })
    // El RLS ya filtra lo no publicado; esto repite el criterio para que un
    // administrador (que SÍ ve los borradores) no los vea en la web pública.
    .in('estado', ['publicado', 'programado'])
    .lte('publicado_en', new Date().toISOString())
    .order('destacado', { ascending: false })
    .order('publicado_en', { ascending: false })
    .range(desde, desde + limite - 1);

  if (opts.categoria) {
    const { data: cat } = await supabase
      .from('blog_categories').select('id').eq('slug', opts.categoria).maybeSingle();
    if (!cat) return { articulos: [], total: 0 };
    q = q.eq('categoria_id', cat.id);
  }
  if (opts.ciudad) q = q.ilike('ciudad', opts.ciudad);
  if (opts.estilo) q = q.ilike('estilo', opts.estilo);
  if (opts.buscar?.trim()) q = q.or(`titulo.ilike.%${opts.buscar}%,extracto.ilike.%${opts.buscar}%`);

  const { data, error, count } = await q;
  if (error) throw error;
  return { articulos: (data || []) as BlogArticulo[], total: count ?? 0 };
}

export async function leerArticulo(slug: string): Promise<BlogArticulo | null> {
  const { data, error } = await supabase
    .from('blog_posts').select('*').eq('slug', slug).maybeSingle();
  if (error) throw error;
  return (data as BlogArticulo) ?? null;
}

export async function articulosRelacionados(a: BlogArticulo, limite = 3): Promise<BlogArticulo[]> {
  let q = supabase
    .from('blog_posts').select(CAMPOS_LISTA)
    .in('estado', ['publicado', 'programado'])
    .lte('publicado_en', new Date().toISOString())
    .neq('id', a.id)
    .order('publicado_en', { ascending: false })
    .limit(limite);
  if (a.estilo) q = q.ilike('estilo', a.estilo);
  else if (a.categoria_id) q = q.eq('categoria_id', a.categoria_id);
  const { data } = await q;
  return (data || []) as BlogArticulo[];
}

// ── Datos REALES del catálogo para anclar el artículo ───────────────────────
// Un artículo de «bachata en Madrid» enseña los locales de Madrid que están de
// verdad en Supabase. Si no hay ninguno se dice, no se rellena con nada.

export type LocalDelArticulo = {
  id: string; name: string; city: string | null; type: string | null;
  image_url: string | null; address: string | null; style: string[] | null;
};
export type EventoDelArticulo = {
  id: string; title: string; date: string | null; city: string | null; image: string | null;
};

export async function catalogoDelArticulo(a: Pick<BlogArticulo, 'ciudad' | 'estilo'>): Promise<{
  locales: LocalDelArticulo[]; eventos: EventoDelArticulo[];
}> {
  if (!a.ciudad) return { locales: [], eventos: [] };

  // Solo locales que NO estan marcados como inexistentes. `verificado` es
  // null mientras nadie los ha revisado, y eso sigue valiendo: lo que se
  // excluye es lo comprobado como dato de muestra. Enviar a un lector a una
  // discoteca que no existe es peor que no tener seccion.
  let ql = supabase
    .from('venues')
    .select('id,name,city,type,image_url,address,style')
    .ilike('city', a.ciudad)
    .not('verificado', 'is', false)
    .order('verificado', { ascending: false, nullsFirst: false })
    .order('reclamado', { ascending: false })
    .limit(8);
  if (a.estilo) ql = ql.contains('style', [a.estilo]);

  const hoy = new Date().toISOString().slice(0, 10);
  const qe = supabase
    .from('events')
    .select('id,title,date,city,image')
    .ilike('city', a.ciudad)
    .gte('date', hoy)
    .order('date')
    .limit(4);

  const [rl, re] = await Promise.all([ql, qe]);

  // Si el filtro por estilo no devuelve nada, se reintenta sin él: es mejor
  // enseñar los locales de la ciudad que una sección vacía. Lo que NO se hace
  // es inventarlos.
  let locales = (rl.data || []) as LocalDelArticulo[];
  if (locales.length === 0 && a.estilo) {
    const { data } = await supabase
      .from('venues').select('id,name,city,type,image_url,address,style')
      .ilike('city', a.ciudad).not('verificado', 'is', false)
      .order('reclamado', { ascending: false }).limit(8);
    locales = (data || []) as LocalDelArticulo[];
  }

  return { locales, eventos: (re.data || []) as EventoDelArticulo[] };
}

// ── Administración ──────────────────────────────────────────────────────────

export async function listarTodosParaAdmin(estado?: string): Promise<BlogArticulo[]> {
  let q = supabase.from('blog_posts')
    .select(CAMPOS_LISTA + ',updated_at,vistas')
    .order('updated_at', { ascending: false }).limit(200);
  if (estado) q = q.eq('estado', estado);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as unknown as BlogArticulo[];
}

export async function guardarArticulo(a: Partial<BlogArticulo>): Promise<BlogArticulo> {
  const payload = { ...a };
  delete (payload as Record<string, unknown>).lectura_min; // lo calcula la BD
  delete (payload as Record<string, unknown>).created_at;
  delete (payload as Record<string, unknown>).updated_at;
  delete (payload as Record<string, unknown>).vistas;

  const { data, error } = a.id
    ? await supabase.from('blog_posts').update(payload).eq('id', a.id).select().single()
    : await supabase.from('blog_posts').insert(payload).select().single();
  if (error) throw error;
  return data as BlogArticulo;
}

export async function borrarArticulo(id: string): Promise<void> {
  const { error } = await supabase.from('blog_posts').delete().eq('id', id);
  if (error) throw error;
}
