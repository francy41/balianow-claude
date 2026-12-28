// Supabase Edge Function — send-email
// Envía correos transaccionales con Resend (bienvenida, aprobaciones, ventas…).
// POST { to, type, data }  →  { sent } | { notConfigured }
//
// Env (supabase secrets set ...):
//   RESEND_API_KEY   = re_...        (de resend.com)
//   EMAIL_FROM       = "BailaNow <hola@bailanow.com>"  (dominio verificado en Resend)
//
// Se llama desde el frontend (invoke) tras registro/aprobación, o desde otras funciones.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

// CORS y límite de peticiones van EN LÍNEA, sin importar de ../_shared/, para
// que esta función se pueda desplegar pegándola en el editor del panel de
// Supabase, que solo maneja un fichero. Antes dependía de módulos compartidos y
// por eso no se podía actualizar sin la CLI.
const ORIGENES = [
  // Las DOS a propósito: tras pasar a `www` como dirección principal, la raíz
  // sigue existiendo y redirige, y durante la transición todavía puede llegar
  // alguna petición con ese origen. Quitarla no gana nada y rompe en caliente.
  'https://www.bailanow.com',
  'https://bailanow.com',
  'https://bailanow.vercel.app',
];
if (Deno.env.get('SUPABASE_ENV') !== 'production') {
  ORIGENES.push('http://localhost:3000', 'http://localhost:5173');
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ORIGENES.includes(origin) ? origin : ORIGENES[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

// Contador en memoria de la instancia. Se reinicia en cada arranque en frío, así
// que no es una defensa fuerte: solo frena ráfagas obvias.
const cubos = new Map<string, { n: number; hasta: number }>();
function limitado(req: Request, max: number, ventanaMs: number): boolean {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'desconocida';
  const ahora = Date.now();
  const c = cubos.get(ip);
  if (!c || ahora > c.hasta) { cubos.set(ip, { n: 1, hasta: ahora + ventanaMs }); return false; }
  c.n += 1;
  return c.n > max;
}

const RESEND_KEY = Deno.env.get('RESEND_API_KEY') ?? '';

// El valor por defecto es el dominio PROPIO, verificado en Resend desde el
// 20/05/2026 (comprobado contra su API: status "verified", sending "enabled").
//
// Antes caía a `onboarding@resend.dev`, y ESE remitente es justo el que Resend
// limita al modo de pruebas: solo deja escribir al dueño de la cuenta. Como el
// secreto EMAIL_FROM nunca llegó a ponerse, en la práctica la plataforma no
// podía escribir a ningún usuario — bienvenidas, reclamaciones y avisos de
// venta devolvían 502 sin llegar. No se notaba porque apenas se manda correo.
// Con el dominio ya verificado, el valor por defecto correcto es este, y así no
// depende de que alguien se acuerde de poner un secreto.
const FROM = Deno.env.get('EMAIL_FROM') ?? 'BailaNow <hola@bailanow.com>';
const APP = 'https://www.bailanow.com';

// Los correos usan los colores REALES de la marca (src/index.css): --brand
// #E5127D y --brand-secondary #C026D3. Antes pintaban #f97316, el naranja
// heredado que en tailwind.config.js ya resuelve al rosa — en la web no se
// notaba, pero aqui el hex es literal y los correos salian de otro color.
//
// WHY el color solido va ANTES del degradado y no en vez de el: Outlook no
// pinta `linear-gradient`, y sin un `background` plano que lo preceda el texto
// blanco de la cabecera y de los botones se quedaba sobre nada.
const shell = (title: string, body: string) => `
<div style="font-family:system-ui,Segoe UI,sans-serif;max-width:560px;margin:0 auto;background:#fff">
  <div style="background:#E5127D;background:linear-gradient(135deg,#E5127D,#C026D3);padding:24px;text-align:center">
    <h1 style="color:#fff;margin:0;font-size:24px;font-weight:900">BailaNow</h1>
  </div>
  <div style="padding:28px 24px;color:#1f2937;font-size:15px;line-height:1.6">
    <h2 style="font-size:20px;margin:0 0 12px">${title}</h2>
    ${body}
  </div>
  <div style="padding:18px 24px;background:#faf7fb;color:#9ca3af;font-size:12px;text-align:center">
    BailaNow · el ecosistema de la danza latina · <a href="${APP}" style="color:#E5127D">bailanow.com</a>
  </div>
</div>`;

// Nada de HTML venido de fuera dentro de un correo.
//
// Esto SOLO se aplicaba a las plantillas `admin_*`. Las de usuario metían
// `name`, `detail`, `targetName` y `reason` en crudo, y `name` viene del
// formulario de alta: quien se registra elige lo que va en el asunto y en el
// cuerpo del correo de bienvenida. Juntado con que el destinatario (`to`) lo
// pone la petición, eso es un relay: un correo con la imagen de BailaNow,
// desde el dominio de verdad de BailaNow, con el texto y los enlaces que
// quiera quien llame. Es el phishing más creíble que existe, y de paso quema
// la reputación del dominio, que es lo que mantiene vivos los correos de
// verdad (altas, recibos, avisos).
const limpiar = (v: unknown, tope: number) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').slice(0, tope);

const esc = (v: unknown) => limpiar(v, 120);

// Para los textos largos que escribe un administrador a mano (el motivo de una
// reclamación, el detalle de una reserva): 120 caracteres los cortaban a media
// frase.
const escTexto = (v: unknown) => limpiar(v, 600);

const SB_URL = () => Deno.env.get('SUPABASE_URL') ?? '';
const SB_KEY = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

// El token que trae la petición, si trae alguno.
function bearer(req: Request): string {
  const h = req.headers.get('Authorization') ?? '';
  return h.toLowerCase().startsWith('bearer ') ? h.slice(7).trim() : '';
}

/**
 * ¿Quien llama es administrador?
 *
 * WHY se comprueba aquí dentro y no con `verify_jwt`: esa casilla NO autentica
 * a nadie. La clave anon es un JWT válido firmado por el proyecto y va en el
 * paquete del navegador, así que la pasa cualquiera. Es la lección que dejó
 * `smart-worker`, y está escrita en CLAUDE.md.
 */
async function esAdmin(req: Request): Promise<boolean> {
  const token = bearer(req);
  const url = SB_URL(), key = SB_KEY();
  if (!token || !url || !key) return false;

  // La propia clave de servicio vale: la usan los procesos del servidor, que no
  // son una persona y no tienen fila en `profiles`.
  if (token === key) return true;

  try {
    const r = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
    });
    if (!r.ok) return false;
    const u = await r.json();
    if (!u?.id) return false;

    const p = await fetch(`${url}/rest/v1/profiles?select=role&id=eq.${u.id}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!p.ok) return false;
    const filas = await p.json();
    return ['admin', 'superadmin'].includes(String(filas?.[0]?.role ?? ''));
  } catch { return false; }
}

/**
 * Para el correo de bienvenida: ¿esta dirección es la de una cuenta recién
 * creada? Devuelve el nombre GUARDADO, o null si no procede enviarlo.
 *
 * WHY: en el alta puede no haber sesión todavía (cuando falta verificar el
 * correo), así que no se puede exigir uno. Lo que sí se puede exigir es que la
 * dirección corresponda a un alta real y reciente, y tomar el nombre de la base
 * de datos en vez de creerse el que venga en la petición. Así quien llame no
 * elige ni a quién se escribe ni qué pone.
 */
async function altaReciente(email: string): Promise<string | null> {
  const url = SB_URL(), key = SB_KEY();
  if (!url || !key) return null;
  try {
    const desde = new Date(Date.now() - 15 * 60_000).toISOString();
    const r = await fetch(
      `${url}/rest/v1/profiles?select=full_name&email=eq.${encodeURIComponent(email)}` +
      `&created_at=gte.${encodeURIComponent(desde)}&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!r.ok) return null;
    const filas = await r.json();
    if (!filas?.length) return null;
    return String(filas[0].full_name ?? '').trim() || 'bailarín/a';
  } catch { return null; }
}

// Destinatarios de los avisos internos: quien tenga admin o superadmin en la
// base de datos. Así, al añadir o quitar un administrador, los avisos siguen
// solos — no hay ninguna dirección escrita a mano en el código.
async function resolveAdmins(): Promise<string[]> {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !key) return [];
  try {
    const r = await fetch(
      `${url}/rest/v1/profiles?select=email&role=in.(admin,superadmin)`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!r.ok) return [];
    const rows = await r.json();
    return (rows as { email?: string }[])
      .map(x => String(x.email ?? '').trim())
      .filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  } catch { return []; }
}

// Cuántas veces se ha reportado a esta persona. Se cuenta aquí, con la clave de
// servicio, porque `user_reports` solo deja a cada usuario ver los suyos: el
// navegador de quien denuncia no puede saber si hay un patrón.
async function contarReportes(userId: string): Promise<number> {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !key || !/^[0-9a-f-]{36}$/i.test(userId)) return 1;
  try {
    const r = await fetch(
      `${url}/rest/v1/user_reports?select=id&reported_id=eq.${userId}`,
      { headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: 'count=exact' } },
    );
    if (!r.ok) return 1;
    const rango = r.headers.get('content-range') ?? '';
    const total = Number(rango.split('/')[1]);
    return Number.isFinite(total) && total > 0 ? total : 1;
  } catch { return 1; }
}

// Datos del resumen diario. Se calculan en la BD (`resumen_reportes`) porque
// `user_reports` solo deja a cada usuario ver los suyos: ni el navegador de
// quien denuncia ni esta función sin clave pueden ver el conjunto.
async function resumenReportes(): Promise<Record<string, any> | null> {
  const url = SB_URL(), key = SB_KEY();
  if (!url || !key) return null;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/resumen_reportes`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!r.ok) { console.error('[send-email] resumen_reportes', r.status, await r.text()); return null; }
    return await r.json();
  } catch (e) { console.error('[send-email] resumen_reportes', String(e)); return null; }
}

// Umbral a partir del cual un reporte deja de esperar al resumen y se avisa al
// momento. Tres es "hay un patrón", no "alguien se ha quejado".
const REPORTES_URGENTE = 3;

const btn = (href: string, text: string) =>
  `<a href="${href}" style="display:inline-block;background:#E5127D;background:linear-gradient(135deg,#E5127D,#C026D3);color:#fff;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;margin-top:12px">${text}</a>`;

// En el ASUNTO no se escapa HTML: un asunto no es HTML, y escaparlo enseñaría
// "&amp;" a quien se llame "Ron & Ana". Lo que sí se quita son los saltos de
// línea y los caracteres de control, que son lo que parte una cabecera.
const asunto = (v: unknown) => Array.from(String(v ?? ''))
  .map(c => { const n = c.codePointAt(0) ?? 0; return n < 32 || n === 127 ? ' ' : c; })
  .join('').trim().slice(0, 120);

function template(type: string, d: Record<string, any>): { subject: string; html: string } {
  const name = esc(d.name);
  const nameAsunto = asunto(d.name);
  switch (type) {
    case 'welcome':
      return { subject: `¡Bienvenido/a a BailaNow, ${nameAsunto}! 💃`, html: shell(`¡Hola ${name}! 👋`,
        `<p>Gracias por unirte a <b>BailaNow</b>, el ecosistema de la danza latina.</p>
         <p>Descubre eventos, clases, artistas y locales de tu ciudad, o crea tu perfil para conseguir bolos y vender tus servicios.</p>${btn(APP, 'Empezar')}`) };
    // El texto va AQUÍ, no en la petición, por la misma razón que el `default` no
    // admite contenido libre: una plantilla que acepte prosa del cliente convierte
    // esta función en un relay de phishing con la imagen y el dominio de BailaNow.
    case 'acceso_admin':
      return { subject: 'Tu acceso de administrador en BailaNow sigue activo', html: shell(`Hola ${name} 👋`,
        `<p>Te escribimos para confirmarte que tu cuenta de <b>BailaNow</b> tiene permisos de
          <b>administrador</b> y sigue activa.</p>
         <p>Desde el panel puedes gestionar locales, eventos, artistas y reservas, revisar
          reclamaciones de perfiles y atender los reportes de la comunidad.</p>
         <p>Si no recuerdas la contraseña, entra con «¿Olvidaste tu contraseña?» y te llegará
          un enlace para cambiarla.</p>
         <p style="color:#6b7280;font-size:14px">Si prefieres no tener este nivel de acceso,
          respóndenos a este correo y lo retiramos sin problema.</p>${btn(`${APP}/admin`, 'Entrar al panel')}`) };
    case 'creator_approved':
      return { subject: '🎉 ¡Tu solicitud en BailaNow ha sido aprobada!', html: shell('¡Enhorabuena! 🎉',
        `<p>Tu solicitud como creador ha sido <b>aprobada</b>. Ya puedes crear tu perfil y tu panel de control.</p>
         <p>Recibirás reservas, podrás cobrar online, publicar tus cursos y hacer directos.</p>${btn(`${APP}/auth`, 'Crear mi perfil')}`) };
    case 'partner_approved':
      return { subject: '🌎 ¡Ya eres Partner de BailaNow!', html: shell('¡Bienvenido/a al programa Partner! 🌎',
        `<p>Tu solicitud de Partner de ciudad ha sido aprobada. Ya puedes gestionar los eventos de tu zona y ganar comisiones.</p>${btn(`${APP}/partner`, 'Ir a mi panel')}`) };
    case 'booking':
      return { subject: '📅 Reserva confirmada · BailaNow', html: shell('Reserva confirmada ✅',
        `<p>${escTexto(d.detail) || 'Tu reserva se ha confirmado correctamente.'}</p>${btn(`${APP}/dashboard`, 'Ver mis reservas')}`) };
    case 'sale':
      return { subject: '💸 ¡Nueva venta en BailaNow!', html: shell('¡Has recibido un pago! 💸',
        `<p>${escTexto(d.detail) || 'Se ha registrado una nueva venta en tu cuenta.'}</p>${btn(`${APP}/dashboard`, 'Ver mis ganancias')}`) };
    case 'claim_approved':
      return { subject: `✅ Tu reclamación de "${asunto(d.targetName) || 'perfil'}" fue aprobada`, html: shell('¡Perfil verificado! ✅',
        `<p>Tu solicitud para reclamar <b>${esc(d.targetName) || 'el perfil'}</b> ha sido aprobada. Ya puedes editarlo, recibir reservas y gestionarlo desde tu panel.</p>${btn(`${APP}/dashboard`, 'Ir a mi panel')}`) };
    case 'claim_rejected':
      return { subject: `Tu reclamación de "${asunto(d.targetName) || 'perfil'}" no fue aprobada`, html: shell('Solicitud no aprobada',
        `<p>Tu solicitud para reclamar <b>${esc(d.targetName) || 'el perfil'}</b> no ha sido aprobada${d.reason ? `: <br><i>${escTexto(d.reason)}</i>` : '.'}</p>
         <p>Si crees que es un error o quieres aportar más información, responde a este correo.</p>`) };
    case 'claim_needs_info':
      return { subject: `Necesitamos más información sobre tu reclamación de "${asunto(d.targetName) || 'perfil'}"`, html: shell('Nos falta un dato ✍️',
        `<p>Estamos revisando tu solicitud para reclamar <b>${esc(d.targetName) || 'el perfil'}</b>, pero necesitamos más información antes de continuar:</p>
         <p style="background:#faf7fb;padding:12px 14px;border-radius:10px"><i>${escTexto(d.reason) || 'Por favor contáctanos con más detalles.'}</i></p>
         <p>Responde a este correo con la información solicitada.</p>`) };
    // ── Invitación a reclamar un perfil que ya está publicado ──
    // Va a gente que NO se ha registrado, así que el tono importa: se explica
    // quién somos, por qué está ahí y cómo salir. Sin pie de baja esto es spam,
    // y una sola queja puede tumbar la reputación del dominio y dejar sin
    // correo al resto de la plataforma, avisos de pago incluidos.
    case 'invitacion_perfil': {
      const nombre = esc(d.nombre) || 'tu perfil';
      const url = `${APP}/reclamar/${esc(d.token)}`;
      return {
        subject: `${nombre} ya está en BailaNow — reclama tu perfil`,
        html: shell(`${nombre} ya está en BailaNow`,
          `<p>Hemos creado una ficha de <b>${nombre}</b>${d.ciudad ? ` en ${esc(d.ciudad)}` : ''} dentro de
            <b>BailaNow</b>, el directorio de baile latino donde la gente busca dónde salir a bailar,
            qué eventos hay y a quién contratar.</p>
           <p>La ficha está publicada y la puedes reclamar cuando quieras. Al hacerlo pasas a controlarla:
            editas tus datos y fotos, publicas tus eventos y clases, y recibes reservas y mensajes.
            <b>Reclamarla es gratis.</b></p>
           ${btn(url, 'Reclamar mi perfil')}
           <p style="color:#6b7280;font-size:13px;margin-top:18px">
             Si prefieres que retiremos la ficha, responde a este correo con "BAJA" y la quitamos.
             No volveremos a escribirte.
           </p>`),
      };
    }

    // ── Avisos internos al equipo. El destinatario NO llega en la petición:
    //    se resuelve en el servidor (ver resolveAdmins), así el navegador nunca
    //    ve las direcciones del equipo. El detalle va escapado.
    case 'admin_claim':
      return { subject: '🔔 Nueva reclamación de perfil · BailaNow', html: shell('Hay una reclamación esperando',
        `<p>Alguien ha solicitado reclamar <b>${esc(d.targetName) || 'un perfil'}</b>.</p>
         <p>Revísala y apruébala o recházala desde el panel.</p>${btn(`${APP}/admin/reclamaciones`, 'Revisar reclamación')}`) };
    case 'admin_partner':
      return { subject: '🔔 Nueva solicitud de partner · BailaNow', html: shell('Nueva solicitud de partner',
        `<p>Se ha recibido una solicitud para el programa de partners${d.city ? ` en <b>${esc(d.city)}</b>` : ''}.</p>${btn(`${APP}/admin/partner`, 'Revisar solicitud')}`) };
    case 'admin_creator':
      return { subject: '🔔 Nueva solicitud de creador · BailaNow', html: shell('Nueva solicitud de creador',
        `<p>Se ha recibido una solicitud de creador${d.name ? ` de <b>${esc(d.name)}</b>` : ''}.</p>${btn(`${APP}/admin/solicitudes-creador`, 'Revisar solicitud')}`) };
    case 'admin_signup':
      return { subject: `👤 Alta nueva en BailaNow${d.role ? ` · ${esc(d.role)}` : ''}`, html: shell('Se ha registrado alguien',
        `<p><b>${esc(d.name) || 'Un usuario'}</b> ha creado una cuenta${d.role ? ` como <b>${esc(d.role)}</b>` : ''}${d.city ? ` en ${esc(d.city)}` : ''}.</p>
         <p style="color:#6b7280;font-size:13px">Si estos avisos te resultan demasiados, se pueden agrupar en un resumen diario.</p>${btn(`${APP}/admin/usuarios`, 'Ver usuarios')}`) };
    case 'admin_reporte': {
      // El número de reportes acumulados lo cuenta el servidor (ver contarReportes):
      // el navegador de quien denuncia solo puede ver sus propios reportes.
      const veces = Number(d.veces) || 1;
      const grave = veces >= 3;
      return {
        subject: grave
          ? `🚨 ${veces} reportes acumulados sobre la misma persona · BailaNow`
          : '🚨 Nuevo reporte de usuario · BailaNow',
        html: shell(grave ? 'Hay un patrón, no un caso aislado' : 'Se ha reportado a un usuario',
          `<p>Motivo: <b>${esc(d.reason) || 'sin especificar'}</b>${d.context ? ` · contexto: ${esc(d.context)}` : ''}.</p>
           ${grave
             ? `<p style="background:#fef2f2;border-left:4px solid #dc2626;padding:12px 14px;border-radius:8px">
                  Esta persona acumula <b>${veces} reportes</b>. Conviene revisarlo hoy: desde el panel
                  se puede suspender la cuenta, lo que la saca de los locales y le impide escribir.
                </p>`
             : '<p>Revísalo cuando puedas desde el panel.</p>'}
           ${btn(`${APP}/admin`, 'Abrir reportes')}`),
      };
    }
    // ── Resumen diario de moderación ──
    // Sustituye al correo por cada reporte. Lo manda pg_cron una vez al día, y
    // solo si hay algo que contar: un resumen vacío diario enseña a ignorarlo,
    // y el día que traiga algo tampoco se leerá.
    case 'admin_resumen': {
      const pend = Number(d.pendientes) || 0;
      const nuevos = Number(d.nuevos) || 0;
      const reinc: { nombre: string; veces: number }[] = Array.isArray(d.reincidentes) ? d.reincidentes : [];
      const motivos: { motivo: string; veces: number }[] = Array.isArray(d.motivos) ? d.motivos : [];

      const filas = (xs: { veces: number }[], etiqueta: (x: any) => string) => xs
        .map(x => `<li>${etiqueta(x)} — <b>${Number(x.veces) || 0}</b></li>`).join('');

      return {
        subject: reinc.length
          ? `🚨 Moderación: ${reinc.length} ${reinc.length === 1 ? 'persona reincidente' : 'personas reincidentes'} · BailaNow`
          : `📋 Moderación del día: ${nuevos} ${nuevos === 1 ? 'reporte nuevo' : 'reportes nuevos'} · BailaNow`,
        html: shell('Resumen de moderación',
          `<p><b>${nuevos}</b> ${nuevos === 1 ? 'reporte nuevo' : 'reportes nuevos'} en las últimas 24 h ·
            <b>${pend}</b> sin resolver en total.</p>
           ${reinc.length
             ? `<p style="background:#fef2f2;border-left:4px solid #dc2626;padding:12px 14px;border-radius:8px">
                  <b>Acumulan ${REPORTES_URGENTE} reportes o más:</b>
                  <ul style="margin:8px 0 0;padding-left:18px">${filas(reinc, x => esc(x.nombre))}</ul>
                </p>`
             : '<p style="color:#6b7280">Nadie acumula un patrón de reportes. Nada urgente.</p>'}
           ${motivos.length
             ? `<p style="margin-top:16px">Motivos del día:</p>
                <ul style="margin:6px 0 0;padding-left:18px;color:#4b5563">${filas(motivos, x => esc(x.motivo))}</ul>`
             : ''}
           ${btn(`${APP}/admin`, 'Abrir reportes')}`),
      };
    }
    case 'admin_dispute':
      return { subject: '⚠️ Disputa abierta · BailaNow', html: shell('Se ha abierto una disputa',
        `<p>Hay una disputa esperando mediación. Conviene atenderla pronto: hay dinero retenido de por medio.</p>${btn(`${APP}/admin/disputas`, 'Ver disputa')}`) };

    default:
      // Sin contenido libre del usuario: evita usar esta función como relay de phishing.
      return { subject: 'BailaNow', html: shell('BailaNow', '<p>Tienes una novedad en BailaNow.</p>' + btn(APP, 'Abrir BailaNow')) };
  }
}

serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (limitado(req, 20, 60_000)) return json({ error: 'Demasiadas peticiones' }, 429);
  if (!RESEND_KEY) return json({ notConfigured: true });

  let body: Record<string, any>;
  try { body = await req.json(); } catch { return json({ error: 'Body inválido' }, 400); }

  const type = String(body.type ?? 'generic');
  const esAviso = type.startsWith('admin_');

  // En los avisos internos el destinatario lo pone el servidor. Si viniera en la
  // petición, cualquiera podría usar esta función para mandar correos a quien
  // quisiera con la imagen de BailaNow.
  let destinatarios: string[];
  if (esAviso) {
    destinatarios = await resolveAdmins();
    if (destinatarios.length === 0) return json({ sent: false, sinDestinatarios: true });
  } else {
    const to = String(body.to ?? '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({ error: 'Email destino no válido' }, 400);
    destinatarios = [to];
  }

  const datos = { ...(body.data || {}) };

  // ── Quién puede escribir a quién ──────────────────────────────────────────
  // El comentario de arriba ya decía que un destinatario venido en la petición
  // convierte esto en un relay. Se había cerrado para los avisos `admin_*` y
  // seguía abierto para TODO lo demás: sin sesión, con la clave anon que va en
  // el paquete del navegador, se podía mandar correo con la imagen de BailaNow
  // y desde su dominio real a cualquier dirección. El daño no es el phishing en
  // sí: quema la reputación del dominio, y con ella caen los avisos de pago.
  if (!esAviso) {
    if (type === 'welcome') {
      // Único caso sin sesión posible: en el alta con verificación todavía no
      // la hay. A cambio, la dirección tiene que ser un alta real y reciente, y
      // el nombre sale de la base de datos, no de la petición.
      const nombre = await altaReciente(destinatarios[0]);
      if (!nombre) return json({ sent: false, motivo: 'no procede' });
      datos.name = nombre;
    } else if (!(await esAdmin(req))) {
      // El resto —aprobaciones, reclamaciones, invitaciones, accesos— lo manda
      // siempre un administrador desde su panel.
      return json({ error: 'No autorizado' }, 403);
    }
  }

  if (type === 'admin_reporte' && datos.reported_id) {
    datos.veces = await contarReportes(String(datos.reported_id));
  }

  // ── Un correo por cada reporte era demasiado ruido ────────────────────────
  // El aviso inmediato se reserva para cuando hay patrón; lo demás se junta en
  // el resumen diario. Así el correo que sí llega significa algo.
  if (type === 'admin_reporte' && (Number(datos.veces) || 1) < REPORTES_URGENTE) {
    return json({ sent: false, motivo: 'va al resumen diario' });
  }

  // Los números del resumen NO se creen lo que venga en la petición: los pide
  // la función a la base de datos. Así, una llamada falsa no puede inventarse
  // una crisis de moderación, y como sin nada que contar no se manda nada,
  // tampoco sirve para hacer ruido.
  if (type === 'admin_resumen') {
    const r = await resumenReportes();
    if (!r) return json({ sent: false, motivo: 'sin datos' });
    if ((Number(r.nuevos) || 0) === 0 && !(Array.isArray(r.reincidentes) && r.reincidentes.length)) {
      return json({ sent: false, motivo: 'nada que resumir' });
    }
    Object.assign(datos, r);
  }

  const { subject, html } = template(type, datos);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: destinatarios, subject, html }),
  });
  if (!res.ok) { console.error('[send-email]', await res.text()); return json({ error: 'No se pudo enviar' }, 502); }
  return json({ sent: true, destinatarios: destinatarios.length });
});
