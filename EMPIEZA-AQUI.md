# Francy: lo que te toca a ti

Cuatro cosas. Ninguna necesita que entiendas nada de programación.

Hazlas **en este orden**. La 4 es la más lenta y no depende de ti, así que
cuanto antes la empieces, mejor.

---

## 1 · La clave de firma — 5 minutos

Es lo que demuestra que las actualizaciones de BailaNow las mandas tú. Se hace
**una vez en la vida de la app**.

1. Pulsa la tecla de Windows, escribe `powershell` y ábrelo.
2. Copia esta línea entera y pégala con el botón derecho del ratón:

```powershell
iwr https://raw.githubusercontent.com/francy41/balianow-claude/master/scripts/crear-keystore.ps1 -OutFile "$HOME\crear-keystore.ps1"; powershell -ExecutionPolicy Bypass -File "$HOME\crear-keystore.ps1"
```

3. Pulsa Enter.
4. Cuando te enseñe una contraseña en amarillo, **pégala en tu gestor de
   contraseñas** (ya está copiada, es `Ctrl+V`) y pulsa Enter.
5. Se te abrirá una página de GitHub. Pulsa el botón verde **New repository
   secret**.
6. En *Name* escribe `ANDROID_KEYSTORE_BASE64` · en *Secret* pulsa `Ctrl+V` ·
   **Add secret**.
7. Pulsa otra vez **New repository secret**.
8. En *Name* escribe `ANDROID_KEYSTORE_PASSWORD` · en *Secret* pega la
   contraseña del paso 4 · **Add secret**.
9. Vuelve a PowerShell y pulsa Enter.

**Si ha salido bien verás:** la palabra `LISTO.` en verde, y en GitHub
aparecerán los dos secretos en la lista.

**Después:** copia el fichero que te ha dicho (está en
`Documentos\bailanow-claves`) a un USB o a tu Google Drive.

> **Corrección de algo que te dije mal antes:** perder este fichero **no** es
> el fin de la app. Al subir la versión aceptas *Play App Signing*, así que la
> clave importante la guarda Google y esta es solo la de subida. Si la
> perdieras, se pide un restablecimiento desde el formulario de ayuda de Play
> Console y no afecta a los usuarios. Sigue siendo un trámite que no quieres:
> haz la copia. Pero no te juegas el proyecto en este paso.

**Luego dímelo a mí** y yo genero la app.

> Si te dice que no encuentra `keytool`: instala Java desde
> https://adoptium.net (el botón grande), cierra PowerShell, ábrelo otra vez y
> repite desde el paso 2.

---

## 2 · La cuenta para el revisor de Google — 3 minutos

Google necesita entrar en la app para revisarla, y media app pide iniciar
sesión.

1. Abre https://www.bailanow.com/auth en tu ordenador.
2. Regístrate como un usuario nuevo cualquiera.
3. Usa un correo **que tú puedas leer**. El truco más fácil: tu Gmail de
   siempre poniéndole `+demo` antes de la arroba. Los correos te llegan a tu
   bandeja normal.
4. Pon una contraseña que no uses en ningún otro sitio. **No me la mandes.**
   Guárdala, porque luego la escribirás en Google Play.
5. **Mándame solo el correo** que has usado.

**Si ha salido bien verás:** que puedes entrar en bailanow.com con esa cuenta.

Yo me encargo del resto: le preparo un match con una conversación abierta, una
publicación en el muro y presencia en un local, para que el revisor no se
encuentre pantallas vacías y piense que la app no funciona.

---

## 3 · Capturas de pantalla — **opcional, puedes saltártela**

**Ya tienes 6 capturas válidas** y Google pide un mínimo de 2. Esto solo
añadiría otras 3 enseñando los locales reales. Si vas apurada, déjalo.

Si quieres hacerlo, necesitas tener el proyecto descargado en tu ordenador. En
PowerShell, dentro de la carpeta del proyecto:

```powershell
npm run capturas:play
```

**Si ha salido bien verás:** tres ficheros nuevos en `store-assets\capturas\`
llamados `7-locales`, `8-eventos` y `9-artistas`.

---

## 4 · Los 12 testers — **empieza HOY**

Esto es lo que de verdad marca la fecha de publicación. Google exige **12
personas con la app instalada 14 días seguidos** antes de dejarte publicar.

**Busca 16 o 18 personas, no 12.** Siempre hay quien cambia de móvil o la
desinstala, y si el día 14 te quedas en 11, esa persona vuelve a empezar de
cero.

1. Abre `PRUEBA-CERRADA.md` y copia el mensaje que hay en **«Mensaje listo para
   mandar a los testers»**.
2. Mándaselo por WhatsApp a gente que baile: amigos, alumnos, el grupo del
   local.
3. Apunta en una lista **el Gmail de cada uno** según te lo vayan dando.
4. Crea un grupo de WhatsApp con los que digan que sí. Lo vas a necesitar:
   Google también pide que resumas sus opiniones.

**Si ha salido bien verás:** una lista con 16 o más correos de Gmail.

> Todavía **no** puedes invitarlos: para eso hace falta que la app exista en
> Google Play, y eso espera a la verificación de tu identidad. Lo que haces
> ahora es tenerlos listos.

---

## Y mientras tanto, ¿qué espera?

Solo una cosa: **que Google apruebe tu DNI**.

Cuando lo haga:
1. Verificas el teléfono (ya estará desbloqueado).
2. Se activa el botón **Crear aplicación**.
3. Abres `PLAY-PEGAR-AQUI.md` y vas copiando casilla por casilla.
4. Subes la app que yo habré generado.
5. Invitas a los testers → **empiezan los 14 días**.
