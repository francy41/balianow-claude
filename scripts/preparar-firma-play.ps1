# preparar-firma-play.ps1 — crea la clave de firma y la sube a los secretos de GitHub
#
# Hace de una vez los dos pasos que no se pueden hacer desde una sesion en la
# nube: generar el keystore en TU maquina y guardarlo como secreto del
# repositorio. La contrasena y el keystore NUNCA se escriben en un chat, ni en
# un fichero de texto, ni en el historial: van por tuberia directa a `gh`.
#
# Uso:   powershell -ExecutionPolicy Bypass -File .\scripts\preparar-firma-play.ps1
#
# Requisitos: keytool (viene con cualquier JDK) y gh (GitHub CLI, autenticado
# con `gh auth login`). El script comprueba los dos antes de tocar nada.

$ErrorActionPreference = 'Stop'

$REPO     = 'francy41/balianow-claude'
$ALIAS    = 'bailanow'          # fijado en los workflows: no lo cambies
$KEYSTORE = Join-Path (Get-Location) 'bailanow-upload.keystore'

function Fallo($msg) { Write-Host "`n  ERROR: $msg`n" -ForegroundColor Red; exit 1 }
function Paso($msg)  { Write-Host "`n>> $msg" -ForegroundColor Cyan }

Paso 'Comprobando herramientas'
if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) {
  Fallo 'No encuentro keytool. Instala un JDK 21 (https://adoptium.net) y vuelve a abrir la terminal.'
}
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Fallo 'No encuentro gh. Instalalo desde https://cli.github.com y ejecuta: gh auth login'
}
gh auth status 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Fallo 'gh no esta autenticado. Ejecuta: gh auth login' }
Write-Host '   keytool y gh listos.'

if (Test-Path $KEYSTORE) {
  Write-Host "`n  Ya existe $KEYSTORE" -ForegroundColor Yellow
  Write-Host '  Si es el keystore con el que YA publicaste, NO lo sobrescribas:'
  Write-Host '  perderias la clave de subida de la app.'
  $r = Read-Host '  Escribe BORRAR para generar uno nuevo, o Enter para cancelar'
  if ($r -ne 'BORRAR') { Write-Host '  Cancelado.'; exit 0 }
  Remove-Item $KEYSTORE
}

Paso 'Contrasena de la clave'
Write-Host '   Elige una larga. La necesitaras cada vez que rotes la clave.'
Write-Host '   GUARDALA EN TU GESTOR DE CONTRASENAS antes de seguir.'
$sec1 = Read-Host '   Contrasena' -AsSecureString
$sec2 = Read-Host '   Repitela ' -AsSecureString

$p1 = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec1))
$p2 = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec2))

if ($p1 -ne $p2)      { Fallo 'Las dos contrasenas no coinciden.' }
if ($p1.Length -lt 12) { Fallo 'Demasiado corta: usa 12 caracteres o mas.' }

Paso 'Generando la clave de firma (RSA 4096, 10000 dias)'
# -storepass/-keypass evitan que keytool pregunte por su cuenta. Quedan en la
# linea de ordenes de un proceso tuyo, en tu maquina, durante un segundo.
& keytool -genkeypair -v `
  -keystore $KEYSTORE -storetype PKCS12 `
  -alias $ALIAS -keyalg RSA -keysize 4096 -validity 10000 `
  -dname 'CN=BailaNow, OU=BailaNow, O=BailaNow, L=Madrid, C=ES' `
  -storepass $p1 -keypass $p1
if ($LASTEXITCODE -ne 0) { Fallo 'keytool fallo al generar la clave.' }

Paso 'Comprobando que la contrasena abre el keystore'
& keytool -list -keystore $KEYSTORE -storepass $p1 -alias $ALIAS | Out-Null
if ($LASTEXITCODE -ne 0) { Fallo 'El keystore se creo pero la contrasena no lo abre.' }
Write-Host "   Keystore correcto: $((Get-Item $KEYSTORE).Length) bytes, alias '$ALIAS'."

Paso "Subiendo los dos secretos a $REPO"
# El base64 se construye en memoria y se manda por tuberia: no se guarda en
# ningun fichero ni aparece en el historial de la terminal.
$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($KEYSTORE))

$b64 | gh secret set ANDROID_KEYSTORE_BASE64 --repo $REPO
if ($LASTEXITCODE -ne 0) { Fallo 'No se pudo guardar ANDROID_KEYSTORE_BASE64.' }

$p1 | gh secret set ANDROID_KEYSTORE_PASSWORD --repo $REPO
if ($LASTEXITCODE -ne 0) { Fallo 'No se pudo guardar ANDROID_KEYSTORE_PASSWORD.' }

$b64 = $null; $p1 = $null; $p2 = $null
[GC]::Collect()

Write-Host "`n   Los dos secretos estan en GitHub." -ForegroundColor Green

Paso 'Lanzando el workflow de publicacion'
$lanzar = Read-Host '   Genero ya el AAB firmado (versionCode=1, versionName=1.0)? [s/N]'
if ($lanzar -eq 's' -or $lanzar -eq 'S') {
  gh workflow run 'android-release.yml' --repo $REPO -f versionCode=1 -f versionName=1.0
  if ($LASTEXITCODE -eq 0) {
    Write-Host '   Lanzado. Sigue el progreso con:  gh run watch --repo ' -NoNewline
    Write-Host $REPO
  }
}

Write-Host @"

================================================================
  HECHO. Lo que queda es tuyo y no lo puede hacer un script:

  1. GUARDA fuera del ordenador el fichero
     bailanow-upload.keystore  y su contrasena.
     Si los pierdes, Google puede resetear la clave de subida,
     pero no te ahorra el susto.

  2. NUNCA subas ese fichero al repositorio: es publico.

  3. Descarga app-release.aab desde la pestana Actions y sigue
     ENVIAR-A-PLAY.md para los cuestionarios de Play Console.
================================================================
"@ -ForegroundColor Green
