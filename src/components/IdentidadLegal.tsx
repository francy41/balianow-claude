import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Datos del titular que el artículo 10 de la Ley 34/2002 (LSSI) obliga a
// publicar en la web: denominación, domicilio, correo, NIF y datos registrales.
//
// Salen de `site_config.datos_fiscales` a través de la vista pública
// `identidad_legal`. UNA sola fuente, la misma que usa la facturación: dos
// copias se separan en la primera edición, y aquí separarse significa que la
// factura diga una cosa y la web otra.
//
// Mientras estén vacíos NO se inventa nada. Antes del 1/1/2027 la página
// afirmaba «BailaNow SL» e «Inscrita en el Registro Mercantil correspondiente»
// sin que nadie lo hubiera comprobado, y daba «Madrid, España» como domicilio.
// Declarar una forma jurídica o una inscripción que no existe es una
// declaración falsa en una página pública, no un hueco por rellenar.

interface Identidad {
  nombre: string | null;
  nif: string | null;
  direccion: string | null;
  cp: string | null;
  ciudad: string | null;
  provincia: string | null;
  pais: string | null;
  email: string | null;
  registro_mercantil: string | null;
}

const IdentidadLegal: React.FC = () => {
  const [d, setD] = useState<Identidad | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;
    supabase
      .from('identidad_legal')
      .select('*')
      .maybeSingle()
      .then(({ data }) => {
        if (!vivo) return;
        setD((data as Identidad) || null);
        setCargando(false);
      }, () => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, []);

  if (cargando) return null;

  const domicilio = [d?.direccion, [d?.cp, d?.ciudad].filter(Boolean).join(' '), d?.provincia]
    .filter(Boolean).join(', ');
  const relleno = !!(d?.nombre && d?.nif && domicilio);

  if (!relleno) {
    // Se dice en voz alta, y se dice en la propia página: es la única forma de
    // que no se quede así por olvido. Un aviso en un panel de administración
    // que nadie abre no avisa.
    return (
      <div className="mb-6 p-4 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20">
        <p className="text-sm font-bold text-amber-900 dark:text-amber-200 mb-1">
          Datos identificativos pendientes de publicar
        </p>
        <p className="text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
          El artículo 10 de la Ley 34/2002 (LSSI) obliga a publicar aquí la denominación
          del titular, su NIF, su domicilio y, si es sociedad, sus datos de inscripción
          registral. Todavía no constan, así que esta página no los afirma: preferimos
          decir que faltan antes que declarar unos que no se han comprobado.
          Se rellenan en <strong>SuperAdmin → Facturación</strong> y aparecen aquí solos.
        </p>
      </div>
    );
  }

  return (
    <div className="mb-6 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40">
      <p className="text-xs font-bold uppercase tracking-wide text-ink-tertiary mb-2">
        Datos identificativos (art. 10 LSSI)
      </p>
      <dl className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
        <div><dt className="inline font-semibold">Titular: </dt><dd className="inline">{d!.nombre}</dd></div>
        <div><dt className="inline font-semibold">NIF: </dt><dd className="inline">{d!.nif}</dd></div>
        <div><dt className="inline font-semibold">Domicilio: </dt><dd className="inline">{domicilio}{d!.pais ? `, ${d!.pais}` : ''}</dd></div>
        {d!.email && (
          <div><dt className="inline font-semibold">Correo: </dt>
            <dd className="inline"><a className="text-accent hover:underline" href={`mailto:${d!.email}`}>{d!.email}</a></dd></div>
        )}
        {d!.registro_mercantil && (
          <div><dt className="inline font-semibold">Inscripción registral: </dt><dd className="inline">{d!.registro_mercantil}</dd></div>
        )}
      </dl>
    </div>
  );
};

export default IdentidadLegal;
