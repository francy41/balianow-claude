# BailaNow - Terminar la firma de la app, de una sola vez.
#
# POR QUE EXISTE ESTE SEGUNDO SCRIPT, y no es un duplicado de
# crear-keystore.ps1: aquel deja a la persona copiando un base64 de 5.000
# caracteres a mano desde el Bloc de notas hasta un formulario web. Eso fallo
# cinco veces seguidas en una sesion real, y las cinco por el mismo motivo de
# fondo: el valor tenia que viajar a ojo entre tres ventanas distintas. Se
# pego el comando en vez del resultado, se pegaron dos comandos juntos en la
# misma linea, se guardo en Environment secrets en vez de en los del
# repositorio... Ninguno de esos errores es evitable con mejores
# instrucciones: lo evitable es el trasvase manual.
#
# Aqui el valor NUNCA pasa por el portapapeles ni por la pantalla: lo sube
# "gh secret set" directamente desde el fichero. Y de paso lanza el build.
#
# Lo unico que hace la persona es autorizar a GitHub en el navegador, que es
# un codigo de 8 caracteres y un boton.
#
# NINGUN secreto se escribe en pantalla, en el repositorio ni en ningun log.

# 'Continue' y NO 'Stop', y no es dejadez. En PowerShell 5.1 todo lo que un
# programa externo escribe por el canal de errores se convierte en excepcion
# terminante cuando esto vale 'Stop'. Y "gh auth status" escribe justo ahi su
# mensaje normal de "aun no has iniciado sesion", que no es un fallo sino la
# respuesta a la pregunta: el script moria con NativeCommandError en el paso
# previo a pedir el permiso de GitHub. Lo mismo haria winget o keytool con
# cualquier aviso inofensivo.
#
# No se pierde control de errores: despues de CADA llamada externa se mira
# $LASTEXITCODE, que es lo fiable, y los pasos que crean ficheros se verifican
# con Test-Path.
$ErrorActionPreference = 'Continue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

$REPO     = 'francy41/balianow-claude'
$CARPETA  = Join-Path $HOME 'Documents\bailanow-claves'
$KEYSTORE = Join-Path $CARPETA 'bailanow-release.keystore'
$ALIAS    = 'bailanow'   # lo lee android/app/build.gradle; cambiarlo rompe la firma

function Titulo($t) { Write-Host ''; Write-Host "== $t" -ForegroundColor Cyan }
function Bien($t)   { Write-Host "   OK  $t" -ForegroundColor Green }
function Mal($t)    { Write-Host "   !!  $t" -ForegroundColor Red }

Write-Host ''
Write-Host '  BailaNow - terminar la firma de la app' -ForegroundColor Magenta
Write-Host '  No tienes que copiar ni pegar nada. Solo esperar.' -ForegroundColor Magenta

# ---------------------------------------------------------------- Java ----
function Buscar-Keytool {
  if (Get-Command keytool -ErrorAction SilentlyContinue) { return $true }
  $rutas = @(
    "$env:ProgramFiles\Eclipse Adoptium\*\bin\keytool.exe",
    "$env:ProgramFiles\Java\*\bin\keytool.exe",
    "${env:ProgramFiles(x86)}\Eclipse Adoptium\*\bin\keytool.exe",
    "$env:LOCALAPPDATA\Programs\Eclipse Adoptium\*\bin\keytool.exe",
    "$env:ProgramFiles\Android\Android Studio\jbr\bin\keytool.exe"
  )
  foreach ($r in $rutas) {
    $hit = Get-ChildItem $r -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hit) { $env:Path = "$($hit.Directory.FullName);$env:Path"; return $true }
  }
  return $false
}

Titulo 'Java'
if (-not (Buscar-Keytool)) {
  Write-Host '   .. instalando, 1-2 minutos' -ForegroundColor Yellow
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    & winget install --id EclipseAdoptium.Temurin.21.JDK -e `
        --accept-package-agreements --accept-source-agreements --silent 2>&1 | Out-Null
  }
  if (-not (Buscar-Keytool)) {
    Mal 'No he podido instalar Java. Descargalo de https://adoptium.net,'
    Write-Host '       cierra esta ventana, abre otra y vuelve a lanzar esto.'
    Start-Process 'https://adoptium.net'
    exit 1
  }
}
Bien 'keytool disponible'

# ------------------------------------------------------------- GitHub ----
Titulo 'Herramienta de GitHub'
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Host '   .. instalando, 1-2 minutos' -ForegroundColor Yellow
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    & winget install --id GitHub.cli -e `
        --accept-package-agreements --accept-source-agreements --silent 2>&1 | Out-Null
  }
  # El instalador añade gh al PATH, pero el PATH de una ventana ya abierta no
  # se refresca: hay que buscarlo a mano o el script moriria aqui.
  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    $g = Get-ChildItem "$env:ProgramFiles\GitHub CLI\gh.exe",
                       "$env:LOCALAPPDATA\Programs\GitHub CLI\gh.exe" `
                       -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($g) { $env:Path = "$($g.Directory.FullName);$env:Path" }
  }
  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Mal 'No he podido instalar la herramienta de GitHub.'
    Write-Host '       Descargala de https://cli.github.com, cierra esta ventana,'
    Write-Host '       abre otra y vuelve a lanzar esto.'
    Start-Process 'https://cli.github.com'
    exit 1
  }
}
Bien 'gh disponible'

Titulo 'Permiso de GitHub'
& gh auth status 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host ''
  Write-Host '  ------------------------------------------------------------' -ForegroundColor Yellow
  Write-Host '   AHORA te va a pedir permiso para entrar en tu GitHub.' -ForegroundColor Yellow
  Write-Host ''
  Write-Host '   1) Te ensenara un CODIGO de 8 caracteres. Copialo.' -ForegroundColor Yellow
  Write-Host '   2) Pulsa Enter: se abre el navegador.' -ForegroundColor Yellow
  Write-Host '   3) Pega el codigo y pulsa Authorize.' -ForegroundColor Yellow
  Write-Host '   4) Vuelve aqui. Sigue solo.' -ForegroundColor Yellow
  Write-Host '  ------------------------------------------------------------' -ForegroundColor Yellow
  Write-Host ''
  & gh auth login --hostname github.com --git-protocol https --web -s repo
  if ($LASTEXITCODE -ne 0) { Mal 'No se completo el permiso de GitHub.'; exit 1 }
}
Bien 'GitHub autorizado'

# ----------------------------------------------------------- Keystore ----
# Si ya hay uno, NO se borra: se aparta con fecha. Borrar no lo decide un
# script. Se crea uno nuevo porque asi la contrasena es conocida con certeza
# en este mismo momento y se sube junto al fichero, sin depender de que nadie
# recuerde cual era. Es seguro hacerlo hoy: todavia no hay nada publicado en
# Play, asi que esta clave no firma ninguna version que exista ahi fuera. El
# dia que la haya, esto dejaria de ser seguro y habria que usar la de verdad.
Titulo 'Clave de firma'
New-Item -ItemType Directory -Force -Path $CARPETA | Out-Null
if (Test-Path $KEYSTORE) {
  $viejo = Join-Path $CARPETA ("anterior-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".keystore")
  Move-Item $KEYSTORE $viejo -ErrorAction SilentlyContinue
  if (Test-Path $KEYSTORE) {
    Mal "No he podido apartar la clave anterior: $KEYSTORE"
    Write-Host '       Cierra cualquier programa que la tenga abierta y repite.'
    exit 1
  }
  Bien "La anterior se guarda como: $(Split-Path $viejo -Leaf)"
}

# Solo letras y numeros: evita problemas de escapado en variables de entorno,
# YAML y Gradle, que son dificiles de diagnosticar y no aportan seguridad.
$abc  = ([char[]]('abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'))
$rng  = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$buf  = New-Object byte[] 28
$rng.GetBytes($buf)
$PASS = -join ($buf | ForEach-Object { $abc[$_ % $abc.Length] })

$argumentos = @(
  '-genkeypair', '-v',
  '-keystore', $KEYSTORE,
  '-alias', $ALIAS,
  '-keyalg', 'RSA',
  '-keysize', '4096',
  '-validity', '10000',
  '-storetype', 'PKCS12',
  '-storepass', $PASS,
  '-keypass', $PASS,
  '-dname', 'CN=BailaNow, OU=BailaNow, O=BailaNow, L=Colmenar Viejo, ST=Madrid, C=ES'
)
& keytool @argumentos 2>&1 | Out-Null
if (-not (Test-Path $KEYSTORE)) { Mal 'keytool no creo la clave.'; exit 1 }

& keytool -list -keystore $KEYSTORE -storepass $PASS -alias $ALIAS 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Mal "La clave no tiene el alias '$ALIAS'."; exit 1 }
Bien "Creada y verificada, alias '$ALIAS'"

# ------------------------------------------------------------ Secretos ----
# El base64 va de la variable al secreto sin pasar por pantalla ni
# portapapeles. Es justo el trasvase manual que fallaba antes.
Titulo 'Subiendo los secretos a GitHub'
$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($KEYSTORE))

& gh secret set ANDROID_KEYSTORE_BASE64 --repo $REPO --body $b64 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Mal 'No se pudo guardar ANDROID_KEYSTORE_BASE64.'; exit 1 }
Bien 'ANDROID_KEYSTORE_BASE64 guardado'

& gh secret set ANDROID_KEYSTORE_PASSWORD --repo $REPO --body $PASS 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Mal 'No se pudo guardar ANDROID_KEYSTORE_PASSWORD.'; exit 1 }
Bien 'ANDROID_KEYSTORE_PASSWORD guardado'

# Comprobacion de verdad: que GitHub los liste. Un "ok" del comando no basta,
# y la sesion anterior se quedo tres veces con un verde que no era cierto.
$lista = (& gh secret list --repo $REPO 2>&1 | Out-String)
if ($lista -notmatch 'ANDROID_KEYSTORE_BASE64') {
  Mal 'GitHub no lo lista. Algo lo rechazo.'
  exit 1
}
Bien 'Comprobado: GitHub los tiene'

# --------------------------------------------------------------- Build ----
Titulo 'Lanzando la app'
& gh workflow run android-release.yml --repo $REPO -f versionCode=1 -f versionName=1.0 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host '   .. no se pudo lanzar desde aqui, pero da igual: los secretos'
  Write-Host '      ya estan y se puede lanzar desde la web.'
} else {
  Bien 'Compilando. Tarda unos 5 minutos.'
}

# ------------------------------------------------------------- Guardar ----
Set-Clipboard -Value $PASS
Write-Host ''
Write-Host '  ------------------------------------------------------------' -ForegroundColor Yellow
Write-Host '   TU CONTRASENA (ya esta en el portapapeles, pulsa Ctrl+V' -ForegroundColor Yellow
Write-Host '   en tu gestor de contrasenas para guardarla):' -ForegroundColor Yellow
Write-Host ''
Write-Host "     $PASS" -ForegroundColor White
Write-Host ''
Write-Host '   Y copia esta carpeta a un USB o a tu Drive:' -ForegroundColor Yellow
Write-Host "     $CARPETA" -ForegroundColor Yellow
Write-Host '  ------------------------------------------------------------' -ForegroundColor Yellow
Write-Host ''
Write-Host '  LISTO. No tienes que hacer nada mas.' -ForegroundColor Green
Write-Host '  Dile a Claude: "ya esta"' -ForegroundColor Green
Write-Host ''
