# Crea la clave de firma de BailaNow. Se ejecuta UNA SOLA VEZ en la vida de la app.
#
# Uso (PowerShell):
#   powershell -ExecutionPolicy Bypass -File scripts\crear-keystore.ps1
#
# POR QUE ESTE SCRIPT NO LO EJECUTA CLAUDE, NI GENERA LA CLAVE EN CI:
# quien tenga este fichero y su contraseña puede publicar actualizaciones de
# BailaNow haciendose pasar por su dueño. Por eso se genera en la maquina del
# propietario y no viaja por ningun chat, log ni repositorio. Este repositorio
# ADEMAS es publico.
#
# MATIZ que esta documentacion tenia MAL, y conviene saberlo porque cambia el
# nivel de panico: con Play App Signing activado (que es lo que indica
# PLAY-PEGAR-AQUI.md al subir la version), esta es la clave de SUBIDA, no la
# de firma. Google guarda la de firma. Si se pierde la de subida, el
# propietario puede pedir un restablecimiento desde el formulario de ayuda de
# Play Console; no afecta ni a la clave de firma ni a los usuarios. Lo que SI
# es irrecuperable es perder la clave de firma cuando la gestionas tu mismo,
# sin Play App Signing. Perderla sigue siendo un problema serio y un tramite
# con Google: haz copia. Pero no es el fin de la app.
#
# Lo que hace, en orden: comprueba Java, se niega a pisar un keystore que ya
# exista, genera una contraseña fuerte, crea el keystore sin preguntas, lo
# verifica, deja el base64 en el portapapeles y abre la pagina de GitHub donde
# se pega.

$ErrorActionPreference = 'Stop'
# Sin esto la consola de Windows pinta "contraseÃ±as" en vez de "contraseñas",
# que parece que algo va mal cuando no va mal nada.
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

$CARPETA  = Join-Path $HOME 'Documents\bailanow-claves'
$KEYSTORE = Join-Path $CARPETA 'bailanow-release.keystore'
$APUNTE   = Join-Path $CARPETA 'CONTRASENA-GUARDALA-Y-BORRA-ESTE-FICHERO.txt'
$ALIAS    = 'bailanow'   # lo lee android/app/build.gradle; cambiarlo rompe la firma
$SECRETOS = 'https://github.com/francy41/balianow-claude/settings/secrets/actions'

function Titulo($t) { Write-Host ''; Write-Host "== $t" -ForegroundColor Cyan }
function Bien($t)   { Write-Host "   OK  $t" -ForegroundColor Green }
function Mal($t)    { Write-Host "   !!  $t" -ForegroundColor Red }

# Busca keytool en el PATH y, si no esta, en las rutas donde Windows deja Java.
# Lo segundo no es rebuscar por rebuscar: el instalador de Temurin NO siempre
# añade el JDK al PATH, y el PATH de una ventana ya abierta no se refresca
# aunque lo añada. Sin esto, "instala Java y vuelve a intentarlo" falla la
# segunda vez igual que la primera, que es de las cosas que mas desaniman.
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

Titulo 'Comprobando Java'
if (-not (Buscar-Keytool)) {
  Write-Host '   .. Java no esta. Lo instalo (tarda 1-2 minutos).' -ForegroundColor Yellow
  Write-Host '      Si Windows pide permiso para instalar, acepta.' -ForegroundColor Yellow

  if (Get-Command winget -ErrorAction SilentlyContinue) {
    # winget viene de serie en Windows 10 (1809+) y 11. Evita tener que abrir
    # un navegador, elegir el instalador correcto y ejecutarlo a mano.
    & winget install --id EclipseAdoptium.Temurin.21.JDK -e `
        --accept-package-agreements --accept-source-agreements --silent 2>&1 |
      Out-String | Write-Verbose
  }

  if (-not (Buscar-Keytool)) {
    Mal 'No he podido instalar Java automaticamente.'
    Write-Host ''
    Write-Host '   Hazlo asi, son dos minutos:'
    Write-Host '     1. Entra en  https://adoptium.net'
    Write-Host '     2. Pulsa el boton grande de descarga (Temurin 21, Windows x64).'
    Write-Host '     3. Abre el fichero .msi descargado y dale a Siguiente hasta el final.'
    Write-Host '     4. CIERRA esta ventana de PowerShell y abre una nueva.'
    Write-Host '     5. Vuelve a pegar la misma linea de antes.'
    Write-Host ''
    Start-Process 'https://adoptium.net'
    exit 1
  }
  Bien 'Java instalado'
}
Bien 'keytool disponible'

# Si ya hay un keystore, NO se pisa nunca: sobrescribirlo es lo unico aqui que
# obliga a pedirle un restablecimiento a Google. Pero tampoco se aborta, que es
# lo que hacia antes y dejaba a la persona en un callejon sin salida: habia
# creado la clave, le faltaba solo subir los secretos, y el script se negaba a
# arrancar con un mensaje que no decia como continuar. Reutilizarlo y saltar
# directo a la parte de GitHub es lo que hacia falta.
#
# Para esta via NO hace falta la contraseña: el base64 es leer los bytes del
# fichero. La contraseña solo la necesita ella, para pegarla en GitHub.
$REUTILIZA = Test-Path $KEYSTORE

if ($REUTILIZA) {
  Titulo 'Ya tienes la clave creada'
  Bien "La encontre en: $KEYSTORE"
  Write-Host '   No la toco. Seguimos directamente con los secretos de GitHub.'
  if (Test-Path $APUNTE) {
    Write-Host ''
    Write-Host '   Tu contraseña sigue guardada aqui:' -ForegroundColor Yellow
    Write-Host "     $APUNTE" -ForegroundColor Yellow
    Write-Host '   Abrela con el Bloc de notas cuando GitHub te la pida.' -ForegroundColor Yellow
  }
} else {
  New-Item -ItemType Directory -Force -Path $CARPETA | Out-Null
  Bien "Carpeta lista: $CARPETA"
}

# Solo letras y numeros: 28 caracteres dan de sobra (unos 166 bits) y evitan por
# completo los problemas de escapado al pasar la contraseña por variables de
# entorno, YAML de GitHub Actions y Gradle. Un simbolo raro no añade seguridad
# util aqui y si puede romper el build de forma dificil de diagnosticar.
if (-not $REUTILIZA) {

Titulo 'Generando contraseña'
$abc  = ([char[]]('abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'))
$rng  = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$buf  = New-Object byte[] 28
$rng.GetBytes($buf)
$PASS = -join ($buf | ForEach-Object { $abc[$_ % $abc.Length] })
Bien '28 caracteres, generada en tu equipo (no ha salido de aqui)'

Set-Clipboard -Value $PASS
Set-Content -Path $APUNTE -Value $PASS -Encoding UTF8

Write-Host ''
Write-Host '  ------------------------------------------------------------' -ForegroundColor Yellow
Write-Host '   La contraseña esta EN TU PORTAPAPELES y en este fichero:' -ForegroundColor Yellow
Write-Host "     $APUNTE" -ForegroundColor Yellow
Write-Host ''
Write-Host '   GUARDALA AHORA en tu gestor de contraseñas (Ctrl+V).' -ForegroundColor Yellow
Write-Host '   Sin ella no puedes publicar actualizaciones hasta pedirle a' -ForegroundColor Yellow
Write-Host '   Google un restablecimiento. Evitate el tramite: guardala.' -ForegroundColor Yellow
Write-Host '  ------------------------------------------------------------' -ForegroundColor Yellow
Write-Host ''
Read-Host '  Cuando la tengas guardada, pulsa Enter para seguir'

Titulo 'Creando el keystore'
# -validity 10000 son unos 27 años: Google exige que el certificado siga siendo
# valido mucho despues de 2033. -dname evita las siete preguntas interactivas.
#
# Los argumentos van en un ARRAY y no en una sola linea con comillas: PowerShell
# 5.1 tiene fama ganada de romper el paso de parametros con espacios a un
# ejecutable nativo, y aqui "Colmenar Viejo" y el -dname entero los llevan. Con
# el array, cada elemento llega como un argumento y no depende de como decida
# PowerShell recomponer la linea.
$args_keytool = @(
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
& keytool @args_keytool | Out-Null
if ($LASTEXITCODE -ne 0) { Mal 'keytool fallo al crear el keystore.'; exit 1 }
Bien "Creado: $KEYSTORE"

Titulo 'Verificando'
& keytool -list -keystore $KEYSTORE -storepass $PASS -alias $ALIAS | Out-Null
if ($LASTEXITCODE -ne 0) { Mal "El keystore no contiene el alias '$ALIAS'."; exit 1 }
Bien "Abre con la contraseña y tiene el alias '$ALIAS'"
# Esta linea es SOLO informativa (imprimir hasta cuando vale el certificado) y
# aun asi tumbaba el script entero, justo despues de crear la clave y justo
# antes de copiar el base64: el peor sitio posible para morirse.
#
# Dos fallos encadenados, los dos vistos en una ejecucion real:
#  - keytool esta TRADUCIDO. En un Windows en español imprime "Valido desde",
#    no "Valid from", asi que Select-String no casaba nada.
#  - Y sobre ese nada se llamaba .ToString(), que revienta con
#    InvokeMethodOnNull en vez de no imprimir la fecha y ya.
# Ahora busca el patron en los dos idiomas y, pase lo que pase, no corta.
try {
  $linea = & keytool -list -v -keystore $KEYSTORE -storepass $PASS 2>$null |
           Select-String -Pattern 'Valid from|lido desde' | Select-Object -First 1
  if ($linea) { Bien ($linea.ToString().Trim()) } else { Bien 'Certificado valido unos 27 años' }
} catch { Bien 'Certificado creado' }

} # fin del caso "hay que crearla"

Titulo 'Base64 para GitHub'
$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($KEYSTORE))
Set-Clipboard -Value $b64
Bien "$($b64.Length) caracteres, ya en el portapapeles"

Write-Host ''
Write-Host '  ------------------------------------------------------------' -ForegroundColor Cyan
Write-Host '   AHORA, en la pagina que se abre, DOS cosas:' -ForegroundColor Cyan
Write-Host ''
Write-Host '   1) Boton verde "New repository secret"'
Write-Host '      Name:   ANDROID_KEYSTORE_BASE64'
Write-Host '      Secret: Ctrl+V   (ya lo tienes copiado)'
Write-Host '      Pulsa "Add secret"'
Write-Host ''
Write-Host '   2) En la lista veras ANDROID_KEYSTORE_PASSWORD, de hace meses.'
Write-Host '      Es de un keystore viejo que ya no existe: hay que CAMBIARLA.'
Write-Host '      Pulsa el LAPIZ de su fila, borra lo que haya, pega la'
Write-Host '      contraseña de esta clave y pulsa "Update secret".'
Write-Host ''
Write-Host '   Si dejas la vieja, el build fallara diciendo que la contraseña'
Write-Host '   no abre el keystore, y parecera que te equivocaste al teclear.'
Write-Host '  ------------------------------------------------------------' -ForegroundColor Cyan
Write-Host ''
Start-Process $SECRETOS

# Antes aqui bastaba con pulsar Enter, y eso dio un "LISTO." verde a una
# ejecucion en la que el secreto del base64 NO se habia llegado a guardar: el
# script no puede comprobar GitHub, asi que un Enter de mas se lee como "hecho".
# Peor aun, el Enter borraba acto seguido el fichero con la contraseña. Ahora
# hay que escribir SI, y la pregunta nombra lo que tiene que verse en pantalla.
Write-Host ''
Write-Host '  Comprueba en la LISTA de secretos de GitHub que aparecen los dos:' -ForegroundColor Cyan
Write-Host '    ANDROID_KEYSTORE_BASE64      <- nuevo'
Write-Host '    ANDROID_KEYSTORE_PASSWORD    <- debe decir "now", no "5 months ago"'
Write-Host ''
$conf = Read-Host '  Los ves los dos, y tienes la contraseña guardada? (escribe SI)'
if ($conf.Trim().ToUpper() -ne 'SI') {
  Write-Host ''
  Mal 'Parado sin borrar nada.'
  Write-Host "   Tu contraseña sigue en: $APUNTE"
  Write-Host '   El keystore sigue en:   ' $KEYSTORE
  Write-Host '   Termina en GitHub y vuelve a lanzar este script: detectara la'
  Write-Host '   clave ya creada y te traera otra vez hasta aqui.'
  exit 1
}

# El apunte en claro solo existe como red por si se pierde el portapapeles entre
# medias. Una vez usado, estorba: una contraseña en un .txt del escritorio es
# justo lo que no debe quedarse ahi.
if (Test-Path $APUNTE) {
  Remove-Item $APUNTE -Force
  Bien 'Borrado el fichero con la contraseña en claro'
}

Write-Host ''
Write-Host '  LISTO.' -ForegroundColor Green
Write-Host ''
Write-Host "  El keystore se queda en: $KEYSTORE"
Write-Host '  COPIALO a un segundo sitio (USB, Drive privado, gestor con adjuntos).'
Write-Host '  Sin copia, recuperarte de un disco roto es un tramite con Google.'
Write-Host ''
Write-Host '  Siguiente: Actions -> "Android Release" -> Run workflow (ya viene 1 y 1.0).'
Write-Host ''
