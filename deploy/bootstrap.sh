#!/usr/bin/env bash
# Pone BailaNow en marcha en un servidor propio, de una sola pasada.
#
# POR QUÉ: durante las emisiones de LaLiga los operadores españoles bloquean IPs
# enteras por orden judicial. El bloqueo es por IP, no por dominio, así que
# bailanow.com cae junto con los miles de sitios que comparten su IP de
# Cloudflare. Servir desde una IP propia es lo único que lo evita.
#
# USO (como root, en Debian 12 o Ubuntu 24.04 limpio):
#   bash bootstrap.sh srv.bailanow.com
#
# El dominio es el argumento. Empieza por un subdominio de prueba: así compruebas
# desde España que el bloqueo ha desaparecido ANTES de mover el dominio bueno, y
# si algo falla la web de verdad sigue intacta.
#
# Al terminar relanza con el dominio definitivo:
#   bash bootstrap.sh bailanow.com
set -euo pipefail

DOMINIO="${1:-}"
if [ -z "$DOMINIO" ]; then
	echo "Falta el dominio. Ejemplo:  bash bootstrap.sh srv.bailanow.com" >&2
	exit 1
fi

REPO="https://github.com/francy41/balianow-claude.git"
SRC="/opt/bailanow"
WEBROOT="/var/www/bailanow"

echo "==> 1/6 Paquetes base"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl git ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https

echo "==> 2/6 Node 20"
if ! command -v node >/dev/null || [ "$(node -v | cut -c2-3)" -lt 20 ]; then
	curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
	apt-get install -y -qq nodejs
fi
node -v

echo "==> 3/6 Caddy"
# Caddy obtiene y renueva el certificado de Let's Encrypt solo, por HTTP-01: le
# basta con que el dominio ya apunte aquí y los puertos 80/443 estén abiertos.
if ! command -v caddy >/dev/null; then
	curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
		| gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
	curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
		> /etc/apt/sources.list.d/caddy-stable.list
	apt-get update -qq
	apt-get install -y -qq caddy
fi

echo "==> 4/6 Código y build"
if [ -d "$SRC/.git" ]; then
	git -C "$SRC" fetch --depth 1 origin master -q
	git -C "$SRC" reset --hard origin/master -q
else
	git clone --depth 1 "$REPO" "$SRC" -q
fi
cd "$SRC"
npm ci --no-audit --no-fund --silent
npm run build

# Un build vacío publicado sobre el anterior dejaría la web en blanco. Se
# comprueba antes de copiar nada.
test -f dist/index.html || { echo "ERROR: dist/index.html no existe, build inválido" >&2; exit 1; }
test "$(find dist/assets -type f 2>/dev/null | wc -l)" -gt 0 || { echo "ERROR: dist/assets vacío" >&2; exit 1; }

echo "==> 5/6 Publicar"
mkdir -p "$WEBROOT"
rsync -a --delete dist/ "$WEBROOT/" 2>/dev/null || { apt-get install -y -qq rsync; rsync -a --delete dist/ "$WEBROOT/"; }
chown -R caddy:caddy "$WEBROOT"

echo "==> 6/6 Configurar Caddy"
# Las cabeceras de seguridad NO estaban en el repositorio: las ponía el panel de
# Cloudflare. Van copiadas aquí tal cual se servían en producción, porque al
# salir de Cloudflare se perderían sin que nada avisara.
cat > /etc/caddy/Caddyfile <<EOF
$DOMINIO {
	root * $WEBROOT
	encode zstd gzip

	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		Content-Security-Policy "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' https://js.stripe.com https://cdn.jsdelivr.net https://imasdk.googleapis.com https://www.googletagmanager.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net; img-src 'self' data: blob: https:; media-src 'self' blob: https:; worker-src 'self' blob:; connect-src 'self' https: wss:; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://m.stripe.network https://iframe.videodelivery.net https://www.youtube.com https://www.youtube-nocookie.com https://player.twitch.tv https://open.spotify.com https://w.soundcloud.com https://meet.jit.si https://www.google.com"
		Cross-Origin-Opener-Policy "same-origin-allow-popups"
		Permissions-Policy "camera=(self), microphone=(self), geolocation=(self), payment=(self), usb=(), magnetometer=(), gyroscope=(self), accelerometer=(self), interest-cohort=()"
		Referrer-Policy "strict-origin-when-cross-origin"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "SAMEORIGIN"
		-Server
	}

	# Vite pone un hash en el nombre de cada asset, así que su contenido nunca
	# cambia: se cachean para siempre. El HTML se revalida siempre; si se
	# cacheara, el navegador seguiría pidiendo los assets del despliegue anterior
	# y la web parecería no actualizarse pese a un deploy correcto.
	@assets path /assets/*
	header @assets Cache-Control "public, max-age=31536000, immutable"
	@html path / /index.html
	header @html Cache-Control "no-cache, must-revalidate"

	# La SPA resuelve sus rutas: lo que no sea un fichero real devuelve index.html.
	try_files {path} /index.html
	file_server
}
EOF

caddy validate --config /etc/caddy/Caddyfile
systemctl enable caddy -q 2>/dev/null || true
systemctl restart caddy
sleep 3
systemctl is-active caddy

echo
echo "================================================================"
echo " LISTO.  https://$DOMINIO"
echo "================================================================"
echo
echo "Comprueba desde fuera (móvil con datos, no WiFi):"
echo "   curl -sS -o /dev/null -w '%{http_code}\\n' https://$DOMINIO/"
echo
echo "El certificado tarda unos segundos la primera vez. Si falla:"
echo "   journalctl -u caddy -n 40 --no-pager"
echo
echo "Para actualizar la web en el futuro, vuelve a lanzar este script."
