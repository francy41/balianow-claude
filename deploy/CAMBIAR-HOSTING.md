# Cambiar quién sirve bailanow.com (manual de emergencia)

Para cuando la web deje de verse en España durante un partido. Son 5 minutos.

## Primero: comprobar que es ESO y no otra cosa

La web puede estar bloqueada o puede estar rota, y se arreglan distinto.

```bash
# ¿Responde desde fuera de España?
curl -sS -o /dev/null -w '%{http_code}\n' https://bailanow.com/

# ¿A qué IP apunta?
getent hosts bailanow.com
```

- **Responde 200 desde fuera pero no desde España** → es el bloqueo. Sigue leyendo.
- **No responde desde ningún sitio** → es un fallo real, esto no te sirve.

La otra pista, la definitiva: si al entrar sale una página citando al *Tribunal de Instancia
de Barcelona* y a *LaLiga*, no hay duda. Y ojo: **el bloqueo también se disfraza de error de
certificado** ("La conexión no es privada"), porque el operador corta la conexión por el
medio y el navegador lo interpreta como TLS roto. Antes de dar por hecho que caducó un
certificado, comprueba la fecha de verdad:

```bash
echo | openssl s_client -servername bailanow.com -connect bailanow.com:443 2>/dev/null \
  | openssl x509 -noout -dates
```

## Dónde está cada cosa

| | |
|---|---|
| Registrador y DNS | **Cloudflare** (no cambia nunca) |
| Sirve la web hoy | **Vercel**, proyecto `balianow` |
| Respaldo listo | Worker `balianow-claude`, construye desde `master` sin dominio |
| Respaldo definitivo | Servidor propio → `deploy/bootstrap.sh` |

Los tres se construyen solos desde `master`. Cambiar de uno a otro es **solo DNS**.

## Opción A — volver a Cloudflare (2 minutos)

Útil si Vercel falla. No resuelve el bloqueo de LaLiga: vuelves a IPs compartidas.

1. Cloudflare → **DNS** → borra los CNAME de `bailanow.com` y `www`.
2. Cloudflare → **Workers y Páginas** → `balianow-claude` → pestaña **Dominios** →
   *Agregar dominio* → `bailanow.com`. Repite con `www.bailanow.com`.

Cloudflare recrea los registros (en naranja, que ahí es lo correcto) y emite el certificado.

## Opción B — ir al servidor propio (lo que de verdad lo arregla)

1. En el servidor: `bash deploy/bootstrap.sh bailanow.com`
2. Cloudflare → DNS → los dos registros a tipo **A**, apuntando a la IP del servidor,
   en **nube GRIS**.

Guía completa en `deploy/MIGRACION-VPS.md`.

## La regla que no se puede romper

**Nube GRIS (DNS only) siempre que la web NO la sirva Cloudflare.**

Con la nube naranja el tráfico vuelve a pasar por las IPs de Cloudflare y el bloqueo
regresa, aunque el contenido salga de otro sitio. Es el error que lo echa todo a perder.

La excepción es la opción A: si la web la sirve el Worker, el registro lo gestiona
Cloudflare y va en naranja.

## Lo que aprendimos el 28/11/2026

- **Los dominios personalizados del Worker bloquean el registro DNS.** Mientras el Worker
  reclame el dominio, Cloudflare no deja editarlo: hay que quitarlo del Worker primero.
- **Vercel conservaba un certificado caducado** de julio, de cuando sirvió el dominio. Al
  volver a apuntarle el DNS lo renovó solo, pero tardó unos minutos, y en ese hueco la web
  da un error de seguridad **que no se puede saltar**, porque mandamos HSTS a un año.
  Cuenta con esa ventana y no cambies el DNS en hora punta.
- **Al borrar los registros, la web cae para todo el mundo** hasta crear los nuevos. Ten la
  pantalla de DNS abierta en otra pestaña antes de empezar.
- **El correo no se toca.** MX y TXT de Amazon SES y Resend van en nube gris y se quedan.

## Comprobar que el cambio salió bien

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://bailanow.com/      # 200
getent hosts bailanow.com                                            # la IP nueva
echo | openssl s_client -servername bailanow.com -connect bailanow.com:443 2>/dev/null \
  | openssl x509 -noout -dates                                       # certificado en vigor
curl -sS -o /dev/null -D- https://bailanow.com/ | grep -i content-security   # cabeceras
```

Y lo que ninguna comprobación desde fuera te dice: **ábrela desde una conexión española**,
mejor con datos del móvil y durante un partido. Es la única prueba que cuenta.
