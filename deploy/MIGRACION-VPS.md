# Sacar bailanow.com de las IPs compartidas

## Por qué

Durante las emisiones de LaLiga, los operadores españoles bloquean IPs por orden
del Juzgado de lo Mercantil nº 6 de Barcelona. El bloqueo es **por dirección IP**,
no por dominio: cuando una IP de Cloudflare sirve una emisión pirata, caen todas
las webs que comparten esa IP. `bailanow.com` resuelve a `104.21.18.84` y
`172.67.181.127`, IPs compartidas por miles de sitios.

Según OONI, en el primer semestre de 2026 se bloquearon 7.441 IPs de 36
proveedores. Cloudflare solo tenía 2.218 de ellas, pero concentraba **501.305 de
los dominios afectados (el 90 %)**, justo por meter tantas webs en cada IP.

**Vercel no es alternativa**: también ha sido bloqueado, incluso después de abrir
un canal propio para que LaLiga denunciara. AWS es el proveedor con más IPs
afectadas. El problema no es el proveedor, es **compartir IP**.

La única defensa real es una IP que no comparta nadie.

## Qué se migra

La web es una SPA estática: el Worker de Cloudflare no tiene código de servidor,
solo sirve ficheros con fallback a `index.html`. Por eso la mudanza es sencilla y
no hay backend que mover — Supabase sigue igual, no se toca.

**Ojo con las cabeceras de seguridad.** No estaban en el repositorio: las añadía
el panel de Cloudflare. Están copiadas en `deploy/Caddyfile` tal cual se servían.
Si no se replicaran, la web perdería CSP, HSTS y el resto al migrar.

## Pasos

### 1. Alquilar el VPS

Cualquiera con IP fija dedicada sirve. Lo más barato que va de sobra para una SPA
estática: Hetzner CX22 (~4 €/mes) o DigitalOcean (~6 $/mes). Elige **Debian 12 o
Ubuntu 24.04** y una ubicación europea (Alemania o España) por latencia.

Apunta la IP pública: la necesitas en los pasos 4 y 5.

### 2. Preparar el servidor

Copia `deploy/setup-vps.sh` al VPS y ejecútalo como root:

```bash
scp deploy/setup-vps.sh root@TU_IP:/root/
ssh root@TU_IP 'bash /root/setup-vps.sh'
```

Instala Caddy con el módulo DNS de Cloudflare, crea el usuario `deploy`, la raíz
web y el cortafuegos.

### 3. Token de Cloudflare y configuración

En Cloudflare → *My Profile* → *API Tokens* → *Create Token*, con permisos
**Zone:DNS:Edit** y **Zone:Zone:Read** sobre `bailanow.com`. Luego, en el VPS:

```bash
# pega el token
nano /etc/caddy/cloudflare.env     # CF_API_TOKEN=...

# sube la configuración
scp deploy/Caddyfile root@TU_IP:/etc/caddy/Caddyfile

# VALIDAR ANTES DE ARRANCAR — si hay un error de sintaxis, aquí se ve
ssh root@TU_IP 'caddy validate --config /etc/caddy/Caddyfile'
ssh root@TU_IP 'systemctl restart caddy && systemctl status caddy --no-pager'
```

El token sirve para pedir el certificado **por DNS**, lo que permite tenerlo listo
**antes** de mover el dominio. Esto importa: la web manda HSTS a un año, así que
si alguien que ya ha entrado se encuentra un fallo de TLS, el navegador no le deja
continuar. Con el certificado emitido de antemano, el cambio no deja hueco.

### 4. Clave de despliegue y secretos de GitHub

```bash
ssh-keygen -t ed25519 -f bailanow-deploy -N ""
ssh-copy-id -i bailanow-deploy.pub deploy@TU_IP     # o pega la .pub a mano
```

En GitHub → *Settings* → *Secrets and variables* → *Actions*:

| Secreto | Valor |
|---|---|
| `VPS_HOST` | la IP del servidor |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | contenido de `bailanow-deploy` (la privada) |
| `VITE_SUPABASE_URL` | el mismo que hay en Cloudflare |
| `VITE_SUPABASE_ANON_KEY` | el mismo que hay en Cloudflare |

### 5. Primer despliegue y prueba REAL antes de tocar el DNS

Lanza el workflow **Deploy a VPS** a mano desde la pestaña Actions. Fallará en el
último paso (comprueba `https://bailanow.com`, que todavía apunta a Cloudflare):
es lo esperado. Lo que importa es que los ficheros lleguen.

Comprueba el servidor nuevo sin mover el dominio, forzando la resolución:

```bash
curl -sS --resolve bailanow.com:443:TU_IP https://bailanow.com/ -o /dev/null -w '%{http_code}\n'
curl -sS --resolve bailanow.com:443:TU_IP https://bailanow.com/ -D- -o /dev/null | grep -i "content-security\|strict-transport"
```

Debe dar `200` y mostrar las cabeceras. **No sigas hasta que esto funcione.**

### 6. Cambiar el DNS

En Cloudflare → *DNS*, en los registros de `bailanow.com` y `www`:

1. Cambia el tipo a **A** con valor **TU_IP**.
2. Pon la **nube gris** (DNS only). Esto es lo esencial: con la nube naranja el
   tráfico seguiría pasando por las IPs de Cloudflare y el bloqueo seguiría igual.
3. Baja el TTL a 5 minutos un rato antes, para poder revertir rápido.

El dominio sigue gestionándose en Cloudflare: solo deja de pasar por su proxy.

### 7. Rematar

- Descomenta el disparador `push` en `.github/workflows/deploy-vps.yml`.
- Desconecta el despliegue automático del Worker en Cloudflare, para no publicar
  en dos sitios a la vez.
- Actualiza `CLAUDE.md`: la sección de hosting quedará obsoleta.

## Qué se pierde

- **La CDN de Cloudflare.** Con un VPS europeo y una SPA pequeña no se nota, pero
  deja de haber caché en el borde.
- **La protección DDoS gratuita.** Si hace falta, se puede recuperar con
  Cloudflare en nube gris para el DNS y un cortafuegos en el VPS.
- **Ahora el servidor es tuyo**: actualizaciones de seguridad incluidas.
  `unattended-upgrades` cubre lo básico.

## Honestamente

Una IP dedicada reduce muchísimo el riesgo, pero **no es una garantía jurídica**:
si esa IP acabara alguna vez en la lista, el bloqueo te alcanzaría igual. La
diferencia es que ya no dependes de lo que hagan los otros miles de inquilinos de
tu IP, que es exactamente lo que te ha tumbado la web.
