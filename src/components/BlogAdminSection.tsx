import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Loader2, Plus, Trash2, Eye, Save, X, ExternalLink } from 'lucide-react';
import {
  listarTodosParaAdmin, listarCategorias, guardarArticulo, borrarArticulo, leerArticulo,
  type BlogArticulo, type BlogCategoria,
} from '../lib/blog';
import { useAuthStore } from '../store/appStore';

type AddToast = (opts: { message: string; type: 'success' | 'error' | 'warning' }) => void;

// Estados editoriales. El orden es el del flujo del plan: se escribe, se
// revisa, se aprueba y se publica (o se programa para una fecha).
const ESTADOS: { id: BlogArticulo['estado']; label: string; color: string }[] = [
  { id: 'borrador',   label: 'Borrador',   color: 'bg-gray-100 text-gray-700' },
  { id: 'revision',   label: 'En revisión', color: 'bg-blue-100 text-blue-700' },
  { id: 'aprobado',   label: 'Aprobado',   color: 'bg-indigo-100 text-indigo-700' },
  { id: 'programado', label: 'Programado', color: 'bg-amber-100 text-amber-700' },
  { id: 'publicado',  label: 'Publicado',  color: 'bg-green-100 text-green-700' },
  { id: 'archivado',  label: 'Archivado',  color: 'bg-gray-100 text-ink-tertiary' },
];

const NUEVO: Partial<BlogArticulo> = {
  titulo: '', slug: '', extracto: '', cuerpo: '', estado: 'borrador',
  ciudad: '', estilo: '', pais: 'ES', idioma: 'es', palabras_secundarias: [],
};

export default function BlogAdminSection({ addToast }: { addToast?: AddToast }) {
  const user = useAuthStore(st => st.user);
  const [arts, setArts] = useState<BlogArticulo[]>([]);
  const [cats, setCats] = useState<BlogCategoria[]>([]);
  const [filtro, setFiltro] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<Partial<BlogArticulo> | null>(null);
  const [guardando, setGuardando] = useState(false);

  const aviso = (message: string, type: 'success' | 'error' | 'warning' = 'success') =>
    addToast?.({ message, type });

  const cargar = useCallback(async () => {
    setCargando(true); setError(null);
    try {
      const [a, c] = await Promise.all([listarTodosParaAdmin(filtro || undefined), listarCategorias()]);
      setArts(a); setCats(c);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setCargando(false);
  }, [filtro]);

  useEffect(() => { cargar(); }, [cargar]);

  const abrir = async (id: string) => {
    try { const a = await leerArticulo(id === 'nuevo' ? '' : id); setEdit(a || NUEVO); }
    catch (e) { aviso('No se pudo abrir: ' + (e as Error).message, 'error'); }
  };

  const abrirPorSlug = async (slug: string) => {
    try {
      const a = await leerArticulo(slug);
      if (a) setEdit(a); else aviso('No se encontró el artículo', 'error');
    } catch (e) { aviso('No se pudo abrir: ' + (e as Error).message, 'error'); }
  };

  const guardar = async () => {
    if (!edit?.titulo?.trim()) { aviso('El artículo necesita un título', 'error'); return; }
    if (edit.estado === 'programado' && !edit.publicado_en) {
      aviso('Un artículo programado necesita fecha de publicación', 'error'); return;
    }
    setGuardando(true);
    try {
      const guardado = await guardarArticulo({
        ...edit,
        autor_id: edit.autor_id || user?.id || undefined,
      });
      setEdit(guardado);
      aviso('Artículo guardado');
      cargar();
    } catch (e) {
      aviso('No se pudo guardar: ' + (e as Error).message, 'error');
    }
    setGuardando(false);
  };

  const borrar = async (a: BlogArticulo) => {
    if (!confirm(`¿Borrar «${a.titulo}»? No se puede deshacer.`)) return;
    try { await borrarArticulo(a.id); aviso('Artículo borrado'); cargar(); }
    catch (e) { aviso('No se pudo borrar: ' + (e as Error).message, 'error'); }
  };

  const campo = (k: keyof BlogArticulo, label: string, tipo = 'text', ayuda?: string) => (
    <label className="text-sm block">
      <span className="text-gray-600">{label}</span>
      <input
        type={tipo}
        value={(edit?.[k] as string) || ''}
        onChange={e => setEdit(v => ({ ...v, [k]: e.target.value }))}
        className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
      />
      {ayuda && <span className="text-xs text-ink-tertiary">{ayuda}</span>}
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <BookOpen className="w-6 h-6 text-gray-500 shrink-0 mt-1" />
        <div className="flex-1">
          <h2 className="text-xl font-display font-black text-gray-900">Blog y contenidos</h2>
          <p className="text-sm text-gray-600">
            Los artículos con ciudad y estilo enseñan automáticamente los locales y eventos reales
            de esa ciudad que hay en el catálogo.
          </p>
        </div>
        <button
          onClick={() => setEdit({ ...NUEVO })}
          className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Nuevo artículo
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setFiltro('')}
          className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-semibold border ${
            !filtro ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200 text-gray-700'}`}>
          Todos ({arts.length})
        </button>
        {ESTADOS.map(e => (
          <button key={e.id} onClick={() => setFiltro(e.id)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-semibold border ${
              filtro === e.id ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200 text-gray-700'}`}>
            {e.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 text-sm text-red-700">
          No se pudieron cargar los artículos: {error}
        </div>
      )}

      {cargando ? (
        <div className="p-8 flex justify-center text-gray-500"><Loader2 className="w-5 h-5 animate-spin" /></div>
      ) : arts.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <p className="font-semibold text-gray-900">
            {filtro ? 'No hay artículos en este estado' : 'Todavía no hay ningún artículo'}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            Crea el primero. Hasta que uno esté en «Publicado», el blog público sale vacío.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
              <tr>
                <th className="text-left p-3">Título</th>
                <th className="text-left p-3">Estado</th>
                <th className="text-left p-3">Ciudad / estilo</th>
                <th className="text-left p-3">Publicado</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {arts.map(a => {
                const est = ESTADOS.find(e => e.id === a.estado);
                return (
                  <tr key={a.id}>
                    <td className="p-3">
                      <button onClick={() => abrirPorSlug(a.slug)} className="font-semibold text-gray-900 hover:text-brand text-left">
                        {a.titulo}
                      </button>
                      <p className="text-xs text-ink-tertiary font-mono">/blog/{a.slug}</p>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${est?.color}`}>{est?.label}</span>
                    </td>
                    <td className="p-3 text-gray-600 text-xs">{[a.estilo, a.ciudad].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="p-3 text-gray-500 text-xs">
                      {a.publicado_en ? new Date(a.publicado_en).toLocaleDateString('es-ES') : '—'}
                    </td>
                    <td className="p-3">
                      <div className="flex gap-2 justify-end">
                        <a href={`/blog/${a.slug}`} target="_blank" rel="noreferrer"
                           className="p-1.5 rounded hover:bg-gray-100" title="Ver">
                          <Eye className="w-4 h-4 text-gray-500" />
                        </a>
                        <button onClick={() => borrar(a)} className="p-1.5 rounded hover:bg-red-50" title="Borrar">
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Editor */}
      {edit && (
        <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-4">
          <div className="max-w-4xl mx-auto bg-white rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-black text-lg text-gray-900">
                {edit.id ? 'Editar artículo' : 'Nuevo artículo'}
              </h3>
              <div className="flex items-center gap-2">
                {edit.slug && (
                  <a href={`/blog/${edit.slug}`} target="_blank" rel="noreferrer"
                     className="px-3 py-2 rounded-lg border text-sm flex items-center gap-2">
                    <ExternalLink className="w-4 h-4" /> Previsualizar
                  </a>
                )}
                <button onClick={guardar} disabled={guardando}
                  className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50">
                  {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar
                </button>
                <button onClick={() => setEdit(null)} className="p-2 rounded-lg hover:bg-gray-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">{campo('titulo', 'Título *')}</div>
              <div className="sm:col-span-2">
                {campo('slug', 'Slug (URL)', 'text', 'Si lo dejas vacío se genera del título. Cambiarlo rompe los enlaces ya compartidos.')}
              </div>

              <label className="text-sm">
                <span className="text-gray-600">Estado</span>
                <select
                  value={edit.estado || 'borrador'}
                  onChange={e => setEdit(v => ({ ...v, estado: e.target.value as BlogArticulo['estado'] }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                >
                  {ESTADOS.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
                </select>
              </label>

              <label className="text-sm">
                <span className="text-gray-600">Fecha de publicación</span>
                <input
                  type="datetime-local"
                  value={edit.publicado_en ? new Date(edit.publicado_en).toISOString().slice(0, 16) : ''}
                  onChange={e => setEdit(v => ({ ...v, publicado_en: e.target.value ? new Date(e.target.value).toISOString() : null }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                />
                <span className="text-xs text-ink-tertiary">En «Programado» el artículo aparece solo al llegar esta fecha.</span>
              </label>

              <label className="text-sm">
                <span className="text-gray-600">Categoría</span>
                <select
                  value={edit.categoria_id || ''}
                  onChange={e => setEdit(v => ({ ...v, categoria_id: e.target.value || null }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                >
                  <option value="">Sin categoría</option>
                  {cats.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}
                </select>
              </label>

              {campo('estilo', 'Estilo', 'text', 'Tal como está en el catálogo: Bachata, Salsa…')}
              {campo('ciudad', 'Ciudad', 'text', 'Enseña los locales reales de esa ciudad al final del artículo.')}
              {campo('pais', 'País (código)')}

              <div className="sm:col-span-2">
                <label className="text-sm block">
                  <span className="text-gray-600">Extracto</span>
                  <textarea
                    value={edit.extracto || ''}
                    onChange={e => setEdit(v => ({ ...v, extracto: e.target.value }))}
                    rows={2}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                  />
                  <span className="text-xs text-ink-tertiary">
                    Se usa también como descripción para Google si no pones otra. {(edit.extracto || '').length} caracteres
                    {(edit.extracto || '').length > 160 && ' · Google corta sobre los 160.'}
                  </span>
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="text-sm block">
                  <span className="text-gray-600">Cuerpo (markdown)</span>
                  <textarea
                    value={edit.cuerpo || ''}
                    onChange={e => setEdit(v => ({ ...v, cuerpo: e.target.value }))}
                    rows={18}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm font-mono"
                    placeholder={'## Un subtítulo\n\nUn párrafo con **negrita** y un [enlace interno](/venues).\n\n- Punto uno\n- Punto dos'}
                  />
                  <span className="text-xs text-ink-tertiary">
                    {(edit.cuerpo || '').trim().split(/\s+/).filter(Boolean).length} palabras ·
                    admite ##, ###, listas, citas, negrita, cursiva, enlaces e imágenes.
                  </span>
                </label>
              </div>

              {campo('imagen_url', 'Imagen de portada (URL)')}
              {campo('imagen_alt', 'Texto alternativo de la imagen', 'text', 'Obligatorio para accesibilidad y para Google Imágenes.')}

              <div className="sm:col-span-2 pt-2 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">SEO</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {campo('palabra_clave', 'Palabra clave principal')}
                  {campo('seo_title', 'Título para Google', 'text', 'Si lo dejas vacío se usa el título.')}
                  <div className="sm:col-span-2">
                    <label className="text-sm block">
                      <span className="text-gray-600">Descripción para Google</span>
                      <textarea
                        value={edit.seo_description || ''}
                        onChange={e => setEdit(v => ({ ...v, seo_description: e.target.value }))}
                        rows={2}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
