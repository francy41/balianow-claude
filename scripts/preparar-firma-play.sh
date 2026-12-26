#!/usr/bin/env bash
# preparar-firma-play.sh — crea la clave de firma y la sube a los secretos de GitHub
#
# Version para Mac y Linux del script de PowerShell. Hace los dos pasos que no
# se pueden hacer desde una sesion en la nube: generar el keystore en TU maquina
# y guardarlo como secreto del repositorio. La contrasena y el keystore no se
# escriben en ningun fichero de texto ni en el historial: van por tuberia a gh.
#
# Uso:  bash scripts/preparar-firma-play.sh
#
# Requisitos: keytool (cualquier JDK) y gh (GitHub CLI) autenticado.

set -euo pipefail

REPO='francy41/balianow-claude'
ALIAS='bailanow'            # fijado en los workflows: no lo cambies
KEYSTORE="$PWD/bailanow-upload.keystore"

fallo() { printf '\n  ERROR: %s\n\n' "$1" >&2; exit 1; }
paso()  { printf '\n>> %s\n' "$1"; }

paso 'Comprobando herramientas'
command -v keytool >/dev/null || fallo 'No encuentro keytool. Instala un JDK 21 (https://adoptium.net).'
command -v gh      >/dev/null || fallo 'No encuentro gh. Instalalo desde https://cli.github.com y ejecuta: gh auth login'
gh auth status >/dev/null 2>&1 || fallo 'gh no esta autenticado. Ejecuta: gh auth login'
echo '   keytool y gh listos.'

if [ -f "$KEYSTORE" ]; then
  printf '\n  Ya existe %s\n' "$KEYSTORE"
  echo '  Si es el keystore con el que YA publicaste, NO lo sobrescribas:'
  echo '  perderias la clave de subida de la app.'
  read -r -p '  Escribe BORRAR para generar uno nuevo, o Enter para cancelar: ' r
  [ "$r" = 'BORRAR' ] || { echo '  Cancelado.'; exit 0; }
  rm -f "$KEYSTORE"
fi

paso 'Contrasena de la clave'
echo '   Elige una larga. GUARDALA EN TU GESTOR DE CONTRASENAS antes de seguir.'
read -r -s -p '   Contrasena: ' P1; echo
read -r -s -p '   Repitela  : ' P2; echo

[ "$P1" = "$P2" ]     || fallo 'Las dos contrasenas no coinciden.'
[ ${#P1} -ge 12 ]     || fallo 'Demasiado corta: usa 12 caracteres o mas.'

paso 'Generando la clave de firma (RSA 4096, 10000 dias)'
keytool -genkeypair -v \
  -keystore "$KEYSTORE" -storetype PKCS12 \
  -alias "$ALIAS" -keyalg RSA -keysize 4096 -validity 10000 \
  -dname 'CN=BailaNow, OU=BailaNow, O=BailaNow, L=Madrid, C=ES' \
  -storepass "$P1" -keypass "$P1" \
  || fallo 'keytool fallo al generar la clave.'

paso 'Comprobando que la contrasena abre el keystore'
keytool -list -keystore "$KEYSTORE" -storepass "$P1" -alias "$ALIAS" >/dev/null \
  || fallo 'El keystore se creo pero la contrasena no lo abre.'
echo "   Keystore correcto: $(wc -c < "$KEYSTORE") bytes, alias '$ALIAS'."

paso "Subiendo los dos secretos a $REPO"
# base64 sin saltos de linea, directo a gh por tuberia.
if base64 --help 2>&1 | grep -q -- '-w'; then
  B64=$(base64 -w0 "$KEYSTORE")          # GNU coreutils
else
  B64=$(base64 -i "$KEYSTORE" | tr -d '\n')   # BSD / macOS
fi

printf '%s' "$B64" | gh secret set ANDROID_KEYSTORE_BASE64  --repo "$REPO" \
  || fallo 'No se pudo guardar ANDROID_KEYSTORE_BASE64.'
printf '%s' "$P1"  | gh secret set ANDROID_KEYSTORE_PASSWORD --repo "$REPO" \
  || fallo 'No se pudo guardar ANDROID_KEYSTORE_PASSWORD.'

unset B64 P1 P2
echo '   Los dos secretos estan en GitHub.'

paso 'Lanzando el workflow de publicacion'
read -r -p '   Genero ya el AAB firmado (versionCode=1, versionName=1.0)? [s/N]: ' L
if [ "$L" = 's' ] || [ "$L" = 'S' ]; then
  gh workflow run 'android-release.yml' --repo "$REPO" -f versionCode=1 -f versionName=1.0 \
    && echo "   Lanzado. Sigue el progreso con:  gh run watch --repo $REPO"
fi

cat <<'FIN'

================================================================
  HECHO. Lo que queda es tuyo y no lo puede hacer un script:

  1. GUARDA fuera del ordenador el fichero
     bailanow-upload.keystore  y su contrasena.

  2. NUNCA subas ese fichero al repositorio: es publico.

  3. Descarga app-release.aab desde la pestana Actions y sigue
     ENVIAR-A-PLAY.md para los cuestionarios de Play Console.
================================================================
FIN
