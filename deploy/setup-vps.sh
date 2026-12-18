#!/usr/bin/env bash
# Prepara un VPS Debian/Ubuntu limpio para servir BailaNow.
# Se ejecuta UNA vez, como root, en el servidor recién creado:
#   bash setup-vps.sh
#
# Deja instalado Caddy con el módulo DNS de Cloudflare (necesario para emitir el
# certificado antes de mover el DNS), el directorio web y un usuario sin
# privilegios para que GitHub Actions suba los ficheros.
set -euo pipefail

DOMINIO="bailanow.com"
WEBROOT="/var/www/bailanow"
USUARIO="deploy"

echo "==> Paquetes base"
apt-get update -qq
apt-get install -y -qq curl gnupg libcap2-bin debian-keyring debian-archive-keyring apt-transport-https rsync ufw

echo "==> Caddy (repositorio oficial)"
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
	| gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
	> /etc/apt/sources.list.d/caddy-stable.list
apt-get update -qq
apt-get install -y -qq caddy

echo "==> Módulo DNS de Cloudflare"
# El Caddy del repositorio no trae el módulo de Cloudflare. xcaddy reconstruye el
# binario con él. Sirve para pedir el certificado por DNS-01 y tenerlo listo
# ANTES de mover el dominio, de modo que el cambio no deje un hueco sin HTTPS.
apt-get install -y -qq golang-go
GOBIN=/usr/local/bin go install github.com/caddyserver/xcaddy/cmd/xcaddy@latest
/usr/local/bin/xcaddy build --with github.com/caddy-dns/cloudflare --output /usr/local/bin/caddy-cf
systemctl stop caddy
mv /usr/local/bin/caddy-cf /usr/bin/caddy
setcap cap_net_bind_service=+ep /usr/bin/caddy

echo "==> Usuario de despliegue y raíz web"
id -u "$USUARIO" >/dev/null 2>&1 || useradd -m -s /bin/bash "$USUARIO"
mkdir -p "$WEBROOT"
chown -R "$USUARIO":caddy "$WEBROOT"
chmod 755 "$WEBROOT"
mkdir -p "/home/$USUARIO/.ssh"
chmod 700 "/home/$USUARIO/.ssh"
touch "/home/$USUARIO/.ssh/authorized_keys"
chmod 600 "/home/$USUARIO/.ssh/authorized_keys"
chown -R "$USUARIO":"$USUARIO" "/home/$USUARIO/.ssh"

echo "==> Cortafuegos: solo SSH y web"
ufw allow 22/tcp >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

echo "==> Token de Cloudflare para el reto DNS-01"
# El token se guarda fuera del repositorio y solo lo lee systemd al arrancar.
mkdir -p /etc/caddy
if [ ! -f /etc/caddy/cloudflare.env ]; then
	echo "CF_API_TOKEN=PONER_AQUI_EL_TOKEN" > /etc/caddy/cloudflare.env
	chmod 600 /etc/caddy/cloudflare.env
fi
mkdir -p /etc/systemd/system/caddy.service.d
cat > /etc/systemd/system/caddy.service.d/override.conf <<'EOF'
[Service]
EnvironmentFile=/etc/caddy/cloudflare.env
EOF
systemctl daemon-reload

echo
echo "LISTO. Quedan tres cosas a mano:"
echo "  1. Pega el token de Cloudflare en /etc/caddy/cloudflare.env"
echo "     (permisos: Zone:DNS:Edit y Zone:Zone:Read sobre $DOMINIO)"
echo "  2. Copia deploy/Caddyfile a /etc/caddy/Caddyfile"
echo "  3. Añade la clave pública de despliegue a /home/$USUARIO/.ssh/authorized_keys"
echo "Después:  systemctl restart caddy && systemctl status caddy"
