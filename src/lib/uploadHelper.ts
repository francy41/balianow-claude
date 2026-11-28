/**
 * uploadHelper — sistema unificado para subir archivos
 *
 * Estrategia (en orden):
 *  1) Supabase Storage (si hay sesión) — nuestro, con control de acceso
 *  2) Base64 dataURL — último recurso, solo imágenes pequeñas
 *
 * Devuelve siempre { url, error } — nunca lanza
 *
 * HUBO UN TERCER DESTINO Y SE QUITÓ. Entre medias se intentaba Cloudinary con
 * `cloud_name: 'demo'` y el preset `ml_default`: esa es la cuenta pública de
 * demostración de Cloudinary, no una nuestra. Cuando Supabase fallaba, o cuando
 * no había sesión, las fotos de la gente acababan en un depósito compartido por
 * todo internet, legible por cualquiera y borrable sin aviso — y la subida
 * parecía haber ido bien, porque devolvía una URL válida. Un fallo silencioso
 * que manda ficheros ajenos fuera es peor que un error a la cara.
 */
import { supabase } from './supabase';

// Un dataURL se guarda ENTERO en la columna de la base de datos, y en base64
// ocupa un tercio más que el fichero. Sin tope, una foto de 10 MB se convierte
// en 13 MB de texto dentro de una fila que luego se lee en cada carga.
const MAX_BASE64_MB = 2;

export interface UploadOptions {
  bucket?: 'covers' | 'avatars' | 'gallery' | 'media';
  folder?: string;
  maxSizeMB?: number;
  allowedTypes?: string[];      // ['image/*', 'video/*']
  base64Fallback?: boolean;      // si falla, devolver dataURL
  timeoutMs?: number;
}

export interface UploadResult {
  url: string | null;
  error: string | null;
  fallback?: boolean;            // true si se usó base64
}

const DEFAULTS: Required<UploadOptions> = {
  bucket: 'covers',
  folder: 'general',
  maxSizeMB: 50,
  allowedTypes: ['image/*', 'video/*'],
  base64Fallback: true,
  timeoutMs: 12000,  // 12s max para Storage upload
};

function matchesType(file: File, patterns: string[]): boolean {
  return patterns.some(p => {
    if (p.endsWith('/*')) return file.type.startsWith(p.slice(0, -1));
    return file.type === p;
  });
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsDataURL(file);
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms)),
  ]);
}

/**
 * Sube un archivo a Supabase Storage. SIEMPRE devuelve un objeto.
 */
export async function uploadFile(file: File, options: UploadOptions = {}): Promise<UploadResult> {
  const opts = { ...DEFAULTS, ...options };

  console.log('[upload] start', { name: file.name, size: file.size, type: file.type, bucket: opts.bucket, folder: opts.folder });

  // ── Validations ──────────────────────────────────────────────
  if (!file) return { url: null, error: 'No se proporcionó archivo' };

  if (file.size > opts.maxSizeMB * 1024 * 1024) {
    return { url: null, error: `El archivo supera ${opts.maxSizeMB}MB` };
  }

  if (!matchesType(file, opts.allowedTypes)) {
    return { url: null, error: `Tipo no permitido (${file.type}). Acepta: ${opts.allowedTypes.join(', ')}` };
  }

  // ── Auth check ───────────────────────────────────────────────
  let session: any = null;
  try {
    const { data } = await supabase.auth.getSession();
    session = data?.session;
  } catch (e) {
    console.warn('[upload] session check failed', e);
  }

  if (!session && !opts.base64Fallback) {
    return { url: null, error: 'Debes iniciar sesión para subir archivos' };
  }

  // ── 1) Try Supabase Storage (si hay sesión) ──────────────────
  let fallo: string | null = null;
  if (session) {
    try {
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const safe = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const path = `${opts.folder}/${safe}`;

      const uploadPromise = supabase.storage
        .from(opts.bucket)
        .upload(path, file, {
          upsert: true,
          cacheControl: '3600',
          contentType: file.type || 'application/octet-stream',
        });

      const { error } = await withTimeout(uploadPromise, opts.timeoutMs, 'Storage upload');
      if (error) throw error;

      const { data } = supabase.storage.from(opts.bucket).getPublicUrl(path);
      console.log('[upload] success (Supabase)', data.publicUrl);
      return { url: data.publicUrl, error: null };
    } catch (err: any) {
      fallo = err?.message || 'error desconocido';
      console.warn('[upload] Supabase Storage falló:', fallo);
    }
  }

  // ── 2) Último recurso: base64 ────────────────────────────────
  // Solo para imágenes pequeñas, y diciendo la verdad cuando no se puede.
  if (!opts.base64Fallback) {
    return {
      url: null,
      error: session
        ? `No se pudo subir el archivo (${fallo || 'almacenamiento no disponible'}). Reinténtalo.`
        : 'Debes iniciar sesión para subir archivos',
    };
  }

  if (file.size > MAX_BASE64_MB * 1024 * 1024) {
    return {
      url: null,
      error: `No se pudo subir el archivo y pesa más de ${MAX_BASE64_MB}MB. Reinténtalo o usa una imagen más ligera.`,
    };
  }

  try {
    const dataUrl = await fileToBase64(file);
    console.log('[upload] fallback base64', `${(dataUrl.length / 1024).toFixed(0)}kb`);
    return { url: dataUrl, error: null, fallback: true };
  } catch (err: any) {
    return { url: null, error: err.message || 'No se pudo leer el archivo' };
  }
}

/**
 * Atajo para imágenes
 */
export const uploadImage = (file: File, folder = 'images') =>
  uploadFile(file, { bucket: 'covers', folder, maxSizeMB: 10, allowedTypes: ['image/*'] });

/**
 * Atajo para videos (no usa fallback porque base64 es enorme)
 */
export const uploadVideo = (file: File, folder = 'videos') =>
  uploadFile(file, { bucket: 'covers', folder, maxSizeMB: 100, allowedTypes: ['video/*'], base64Fallback: false });

/**
 * Atajo para avatares
 */
export const uploadAvatar = (file: File, userId: string) =>
  uploadFile(file, { bucket: 'avatars', folder: userId, maxSizeMB: 5, allowedTypes: ['image/*'] });
