# Sacar bailanow.com de las IPs compartidas

## El problema en dos líneas

Durante las emisiones de LaLiga, los operadores españoles bloquean **IPs enteras**
por orden del Juzgado de lo Mercantil nº 6 de Barcelona. `bailanow.com` comparte
las IPs de Cloudflare con miles de sitios y cae con ellas. La web no se avería:
la bloquean por el camino, y por eso vuelve sola al acabar el partido.

Según OONI, en el primer semestre de 2026 se bloquearon 7.441 IPs de 36
proveedores. Cloudflare tenía solo 2.218 de ellas pero el **90 % de los dominios
afectados** (501.305), justo por meter tantas webs en cada IP.

**Vercel y AWS también están bloqueados.** El problema no es el proveedor: es
compartir IP. La única defensa es una dirección que no comparta nadie.

> Una IP residencial (la de tu casa u oficina) juega a favor: los bloqueos van
> contra rangos de *hosting*, que es donde viven las emisiones piratas. Un
> servidor propio en una línea doméstica es, para este problema concreto, mejor
> sitio que un VPS de centro de datos.

---

# CAMINO RÁPIDO (unos 20 minutos)

Estrena en un **subdominio de prueba**. Así compruebas desde España que el
bloqueo ha desaparecido **antes** de tocar el dominio bueno, y si algo sale mal
la web de verdad sigue intacta.

## Paso 1 — Un registro DNS (1 minuto)

En Cloudflare → **DNS** → *Add record*:

| Campo | Valor |
|---|---|
| Type | `A` |
| Name | `srv` |
| IPv4 | la IP pública de tu servidor |
| Proxy status | **DNS only (nube GRIS)** ← imprescindible |

La nube gris es lo esencial. Con la naranja el tráfico seguiría pasando por las
IPs de Cloudflare y el bloqueo seguiría igual.

## Paso 2 — Un comando en el servidor (todo lo demás)

En una máquina **Debian 12 o Ubuntu 24.04** limpia (en Proxmox: una VM o un
contenedor LXC, no el host), como root:

```bash
curl -fsSL https://raw.githubusercontent.com/francy41/balianow-claude/master/deploy/bootstrap.sh \
  | bash -s srv.bailanow.com
```

Instala Node y Caddy, clona el repositorio, compila la web, la publica y obtiene
el certificado de Let's Encrypt. Comprueba que el build no esté vacío antes de
publicar nada y valida la configuración antes de arrancar.

## Paso 3 — Comprobar

Desde el móvil **con datos, sin WiFi**, y mejor **durante un partido**:

```
https://srv.bailanow.com
```

Si carga mientras `bailanow.com` está bloqueado, está resuelto. Esa es la prueba
que importa: ya no dependes de las IPs de Cloudflare.

## Paso 4 — Mover el dominio bueno

Solo cuando el paso 3 funcione. En Cloudflare → DNS, en `bailanow.com` y `www`:

1. Baja el TTL a 5 minutos un rato antes, para poder revertir rápido.
2. Cambia los registros a **A** apuntando a la IP de tu servidor.
3. Ponlos en **nube gris (DNS only)**.

Y en el servidor, relanza el script con el dominio definitivo:

```bash
bash /opt/bailanow/deploy/bootstrap.sh bailanow.com
```

El dominio se sigue gestionando en Cloudflare: solo deja de pasar por su proxy.
Los registros MX y TXT del correo no se tocan.

## Paso 5 — Rematar

- Desconecta el despliegue automático del Worker en Cloudflare, para no publicar
  en dos sitios a la vez.
- Descomenta el disparador `push` en `.github/workflows/deploy-vps.yml` si
  quieres despliegue automático por SSH; si no, cada actualización es volver a
  lanzar el script.
- Actualiza la sección de hosting de `CLAUDE.md`, que quedará obsoleta.

---

# Antes de empezar: ¿sirve tu servidor?

Tres condiciones. Compruébalas **en el servidor**:

```bash
curl -s ifconfig.me; echo          # tu IP pública
sudo ss -lntp | grep -E ':80 |:443 ' || echo "puertos libres"
```

Y desde fuera de tu red (móvil con datos):

```bash
nc -zv TU_IP 443
```

Lo que puede tumbar la idea:

1. **CGNAT** — si la IP que ve tu router no coincide con la de `ifconfig.me`, no
   tienes IP pública propia. Pídesela al operador (suele ser gratis) o ve a VPS.
2. **Puertos 80/443 cerrados** por el operador. Poco común en fibra, pero pasa.
3. **IP dinámica** — se arregla con DDNS actualizando el registro de Cloudflare
   por API.

Si algo de esto falla: un VPS de ~4 €/mes (Hetzner CX22, Debian 12) y los mismos
pasos, idénticos.

---

# Camino largo: cambio sin un segundo de hueco

El camino rápido tiene una ventana de unos segundos entre que el DNS apunta al
servidor nuevo y Caddy obtiene el certificado. Importa porque la web manda **HSTS
a un año**: un visitante que ya haya entrado y pille ese momento verá un error de
seguridad que **no puede saltarse**.

Para evitarlo del todo se pide el certificado **por DNS-01**, que no necesita que
el dominio apunte aún al servidor. Es lo que hacen `deploy/Caddyfile` y
`deploy/setup-vps.sh`: compilan Caddy con el módulo de Cloudflare
(`xcaddy build --with github.com/caddy-dns/cloudflare`) y usan un token de API con
permisos **Zone:DNS:Edit** y **Zone:Zone:Read**.

Con el camino rápido esa ventana solo afecta a quien entre justo en esos segundos,
y el subdominio de prueba ya habrá validado todo lo demás.

---

# Qué se pierde al salir de Cloudflare

- **La CDN.** Con un servidor europeo y una SPA pequeña apenas se nota, pero deja
  de haber caché en el borde.
- **La protección DDoS gratuita.**
- **El servidor pasa a ser tuyo**: actualizaciones incluidas. `unattended-upgrades`
  cubre lo básico.
- **Si se va la luz o el operador reinicia la línea, la web se cae de verdad** —
  eso con Cloudflare no pasaba. Si BailaNow empieza a facturar en serio, lo
  sensato es un VPS.

# Honestamente

Una IP dedicada reduce muchísimo el riesgo pero **no es una garantía jurídica**:
si esa IP acabara en la lista, el bloqueo te alcanzaría igual. La diferencia es
que dejas de depender de lo que hagan los otros miles de inquilinos de tu IP, que
es exactamente lo que ha tumbado la web.

# Estado de verificación

- `deploy/bootstrap.sh` — sintaxis comprobada; el Caddyfile que genera está
  **validado con Caddy real** (`caddy validate` → *Valid configuration*).
- `deploy/Caddyfile` — validado salvo el bloque `tls`, que necesita el módulo de
  Cloudflare presente en el servidor.
- `.github/workflows/deploy-vps.yml` — YAML validado con parser.
- Lo que **no** se ha podido probar desde aquí: la instalación completa en un
  servidor real y el comportamiento desde una conexión española.
