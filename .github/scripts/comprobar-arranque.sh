#!/usr/bin/env bash
# Comprueba que la app ARRANCA de verdad en el emulador.
# Lo ejecuta .github/workflows/android-arranca.yml dentro de android-emulator-runner.
#
# No basta con que `adb install` y `am start` devuelvan 0: una app Capacitor con
# la web mal empaquetada abre igual, en blanco. Por eso se mira el log Y los
# pixeles.
set -uo pipefail

PAQUETE=com.bailanow.app
APK=android/app/build/outputs/apk/debug/app-debug.apk
OUT=artefactos
mkdir -p "$OUT"

# El emulador puede estar aun arrancando: si se lanza la app antes de tiempo,
# `monkey` devuelve 0 igualmente y el proceso no llega a vivir. Fue justo lo
# que paso en la segunda ejecucion -- "la app se cerro sola" cuando en realidad
# nunca se abrio.
echo "=== Esperando a que el sistema termine de arrancar"
adb wait-for-device
for i in $(seq 1 60); do
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break
  sleep 2
done
echo "   sys.boot_completed=$(adb shell getprop sys.boot_completed | tr -d '\r')"
# Quitar el bloqueo de pantalla: con el puesto, la actividad no pasa a primer plano.
adb shell wm dismiss-keyguard >/dev/null 2>&1 || adb shell input keyevent 82 >/dev/null 2>&1 || true

echo "=== Instalando el APK"
adb install -r "$APK" || { echo "::error::No se pudo instalar el APK."; exit 1; }

# Los permisos del APK FUSIONADO, no los del XML. El manifiesto del repositorio
# es solo la entrada: Gradle fusiona el de la app con los de las librerias, y lo
# que acaba dentro puede no ser lo que uno escribio. El 29/12/2026 se anyadieron
# los dos de ubicacion porque sin ellos /cerca y "mi ubicacion" del mapa estaban
# MUERTOS en la app, en silencio: Android deniega al instante, sin dialogo, un
# permiso que no esta declarado. Si alguna vez desaparecen de aqui, esa funcion
# se rompe otra vez sin un solo error en el log, que es justo lo que costo
# encontrar. Informativo a proposito: se imprime y NO suspende, para no tumbar
# el test por un cambio legitimo de permisos.
echo "=== Permisos que declara el APK instalado"
PERMS=$(adb shell dumpsys package "$PAQUETE" 2>/dev/null | grep -oE 'android\.permission\.[A-Z_]+' | sort -u | tr -d '\r')
echo "$PERMS" | sed 's/^/   /'
for p in ACCESS_COARSE_LOCATION ACCESS_FINE_LOCATION CAMERA RECORD_AUDIO INTERNET; do
  echo "$PERMS" | grep -q "android.permission.$p" \
    && echo "   OK  $p" \
    || echo "   AVISO: falta android.permission.$p en el APK fusionado"
done

# Log limpio desde cero, para que lo que salga sea de este arranque.
adb logcat -c

# `am start -W` ESPERA y dice si fue bien; `monkey` devuelve 0 aunque no haya
# encontrado la actividad, que es por lo que la ejecucion anterior no dejo
# rastro de la causa. La salida NO se silencia, a proposito.
echo "=== Abriendo la app"
abrir() {
  adb shell am start -W -n "$PAQUETE/.MainActivity" 2>&1 | tee /tmp/am.txt
  grep -qE "Error|Warning: Activity not started|does not exist" /tmp/am.txt && return 1
  return 0
}
if ! abrir; then
  echo "   primer intento fallido, reintentando a los 5 s"
  sleep 5
  abrir || { echo "::error::No se pudo abrir la app."; exit 1; }
fi

# Tres momentos a proposito: el splash se quita a los 2500 ms (launchAutoHide),
# asi que 1 s cae dentro del splash, 4 s justo despues, y 12 s con la app ya
# asentada. Si a los 4 s esta en blanco y a los 12 pintada, el splash se va
# antes de tiempo.
# Las esperas son INCREMENTALES para que el instante de cada captura sea el que
# dice su nombre: 1, 1+3=4, 4+8=12.
transcurrido=0
for espera in 1 3 8; do
  sleep "$espera"
  transcurrido=$((transcurrido + espera))
  adb exec-out screencap -p > "$OUT/t${transcurrido}s.png" 2>/dev/null
  echo "   captura a los ${transcurrido}s: $(stat -c%s "$OUT/t${transcurrido}s.png" 2>/dev/null || echo 0) bytes"
done

adb logcat -d > "$OUT/logcat.txt" 2>/dev/null
FALLOS=0

echo
echo "=== 1. ¿Excepción fatal o crash?"
if grep -qE "FATAL EXCEPTION|Process: $PAQUETE.*(died|crash)|ANR in $PAQUETE" "$OUT/logcat.txt"; then
  echo "::error::La app ha petado al arrancar. Extracto:"
  grep -E -A12 "FATAL EXCEPTION" "$OUT/logcat.txt" | head -30
  FALLOS=1
else
  echo "   sin excepciones fatales"
fi

echo
echo "=== 2. ¿El proceso sigue vivo?"
if adb shell pidof "$PAQUETE" >/dev/null 2>&1; then
  echo "   vivo (pid $(adb shell pidof "$PAQUETE" | tr -d '\r'))"
else
  echo "::error::El proceso ya no existe: la app se cerró sola."
  FALLOS=1
fi

echo
echo "=== 2b. ¿Está la app en PRIMER PLANO?"
# Esta es la que habria ensenyado la causa de la ejecucion fallida al instante:
# alli las tres capturas eran identicas y de 1,3 MB (el escritorio del
# emulador, que es una foto), frente a los 120 KB de la buena. "Vivo" no es
# "en pantalla".
# TRES fuentes y reintentos, y la distincion que importa: "no lo se" NO es
# "otra app tiene el foco". La version anterior hacia un solo grep de
# mCurrentFocus; el 29/12/2026 ese grep devolvio CADENA VACIA y la ejecucion
# salio roja con la app viva y ejecutando JavaScript. Una comprobacion que no
# sabe responder no puede suspender: eso es un fallo falso, y un fallo falso
# acaba en que nadie mira el verde.
FOCO=""
for intento in 1 2 3 4 5 6 7 8; do
  FOCO=$(
    { adb shell dumpsys window 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp'
      adb shell dumpsys activity activities 2>/dev/null | grep -E 'ResumedActivity|topResumedActivity'
      adb shell dumpsys activity top 2>/dev/null | grep -E '^TASK|ACTIVITY'
    } | tr -d '\r' | grep -v 'null' | head -4
  )
  [ -n "$FOCO" ] && break
  sleep 2
done
if [ -z "$FOCO" ]; then
  echo "   AVISO: ninguna de las tres fuentes de dumpsys dijo quien tiene el foco."
  echo "   Eso es 'no se puede saber', NO 'otra app esta delante'. No cuenta como fallo;"
  echo "   lo que decide entonces es la comprobacion 4 (hay algo pintado) junto con la 2."
elif echo "$FOCO" | grep -q "$PAQUETE"; then
  echo "   la app tiene el foco"
  echo "$FOCO" | head -2 | sed 's/^/   /'
else
  echo "::error::Otra cosa esta en primer plano. Lo que hay en las capturas no es la app:"
  echo "$FOCO" | sed 's/^/   /'
  FALLOS=1
fi

echo
echo "=== 3. ¿Cargó la WebView?"
# Capacitor anuncia en logcat la URL que sirve. Si no aparece, la web no se
# empaquetó donde debe.
if grep -qiE "Capacitor.*(Loading app at|App started|WebView loaded)|Loading app at https://localhost" "$OUT/logcat.txt"; then
  grep -iE "Capacitor.*(Loading app at|App started)" "$OUT/logcat.txt" | head -3
else
  echo "   AVISO: no se encontró la línea de carga de Capacitor en el log."
  echo "   No se trata como fallo por sí solo: el formato del log cambia entre versiones."
  echo "   Lo que decide es la comprobación 4."
fi

echo
echo "=== 4. ¿Hay algo pintado, o está en blanco?"
# Una pantalla en blanco (o de un solo color) es el fallo clásico y no deja
# rastro en el log. Se mide la DESVIACION TIPICA de los pixeles: una imagen de
# un solo color da 0.
python3 - <<'PY'
import glob, struct, zlib, sys

def leer_png(ruta):
    d = open(ruta, 'rb').read()
    if len(d) < 30 or d[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    w, h = struct.unpack('>II', d[16:24])
    prof, tipo = d[24], d[25]
    idat = b''
    i = 8
    while i < len(d):
        ln = struct.unpack('>I', d[i:i+4])[0]
        tag = d[i+4:i+8]
        if tag == b'IDAT':
            idat += d[i+8:i+8+ln]
        i += 12 + ln
    if not idat:
        return None
    canales = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}.get(tipo)
    if canales is None or prof != 8:
        return None
    crudo = zlib.decompress(idat)
    # Deshacer los filtros por linea
    bpp = canales
    paso = w * bpp
    prev = bytearray(paso)
    filas = []
    p = 0
    for _ in range(h):
        f = crudo[p]; p += 1
        linea = bytearray(crudo[p:p+paso]); p += paso
        for x in range(paso):
            a = linea[x-bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x-bpp] if x >= bpp else 0
            if   f == 1: linea[x] = (linea[x] + a) & 255
            elif f == 2: linea[x] = (linea[x] + b) & 255
            elif f == 3: linea[x] = (linea[x] + (a + b) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                linea[x] = (linea[x] + pr) & 255
        filas.append(bytes(linea))
        prev = linea
    return w, h, bpp, filas

fallo = False
for ruta in sorted(glob.glob('artefactos/t*s.png')):
    r = leer_png(ruta)
    if not r:
        print(f'   {ruta}: no se pudo leer (no es un fallo de la app)')
        continue
    w, h, bpp, filas = r
    # Muestreo: 1 de cada 16 pixeles basta y es rapido en Python puro.
    vals = []
    for y in range(0, h, 16):
        f = filas[y]
        for x in range(0, w, 16):
            o = x * bpp
            vals.append((f[o] + f[o+1] + f[o+2]) // 3 if bpp >= 3 else f[o])
    n = len(vals)
    media = sum(vals) / n
    desv = (sum((v - media) ** 2 for v in vals) / n) ** 0.5
    distintos = len(set(vals))
    estado = 'PINTADO' if desv > 6 and distintos > 8 else 'EN BLANCO / UN SOLO COLOR'

    # "No esta en blanco" no es "es nuestra app": una pagina de error del
    # navegador tambien tiene tonos. Se buscan los colores de la marca
    # (#E5127D rosa y #C026D3 fucsia), que estan en la barra y los botones de
    # la Home. Si no hay ni uno, la WebView pinto OTRA cosa.
    marca = 0
    if bpp >= 3:
        for y in range(0, h, 8):
            f = filas[y]
            for x in range(0, w, 8):
                o = x * bpp
                r, g, b = f[o], f[o+1], f[o+2]
                if (abs(r-0xE5) < 40 and abs(g-0x12) < 50 and abs(b-0x7D) < 50) or \
                   (abs(r-0xC0) < 40 and abs(g-0x26) < 50 and abs(b-0xD3) < 50):
                    marca += 1
    print(f'   {ruta}: {w}x{h}  media {media:.0f}  desviacion {desv:.1f}  tonos {distintos}  '
          f'pixeles de marca {marca}  -> {estado}')
    # Solo la ultima captura decide: a 1 s puede estar el splash (que tambien
    # esta pintado) y a 4 s puede haber transicion.
    if ruta.endswith('t12s.png'):
        if estado != 'PINTADO':
            fallo = True
        # SE QUEDA COMO AVISO, Y AHORA SE SABE POR QUE. Dos ejecuciones buenas
        # dieron 120 y 6 pixeles de marca a los 12 s: mismo APK, mismo
        # emulador, veinte veces de diferencia. Depende de por donde vaya la
        # carga en ese instante, asi que CUALQUIER umbral daria fallos falsos.
        # No se convierte en fallo. Sirve para mirar la captura, no para
        # decidir.
        if marca == 0:
            print('   AVISO: ni un pixel de los colores de marca a los 12 s. '
                  'Puede ser normal (pantalla casi blanca) o puede ser que la '
                  'WebView haya pintado otra cosa. Mira la captura.')

if fallo:
    print('::error::A los 12 segundos la pantalla sigue en blanco. La app abre pero no pinta nada.')
    sys.exit(1)
PY
[ $? -ne 0 ] && FALLOS=1

echo
echo "=== Errores de JavaScript en la consola de la WebView"
# Informativo, NO decide. Y uno conocido se filtra a proposito:
#
#   "Error injecting safe area CSS: TypeError: Cannot read properties of null
#    (reading 'style')"
#
# Sale 3 veces en cada arranque y NO es nuestro. Lo lanza el propio Capacitor
# desde node_modules/@capacitor/android/.../plugin/SystemBars.java, que inyecta
# un script con document.documentElement.style.setProperty(...) antes de que el
# documento exista, asi que documentElement es null. Comprobado que no nos
# afecta: en src/ y en index.html no se usa ni una vez var(--safe-area-inset-*);
# lo que usamos es env(safe-area-inset-*), que lo da el navegador por su cuenta
# y no depende de esa inyeccion. Si algun dia se empieza a usar la variable de
# Capacitor, QUITAR este filtro: entonces si importaria.
grep -iE "chromium.*(Uncaught|SyntaxError|TypeError|ReferenceError)|console.*error" "$OUT/logcat.txt" \
  | grep -v "Error injecting safe area CSS" | head -12 \
  || echo "   ninguno (sin contar el de 'safe area CSS' de Capacitor, explicado arriba)"

echo
if [ "$FALLOS" -ne 0 ]; then
  echo "RESULTADO: la app NO arranca correctamente."
  exit 1
fi
echo "RESULTADO: la app arranca y pinta."
