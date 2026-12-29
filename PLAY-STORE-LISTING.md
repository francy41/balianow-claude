# 📱 Ficha de Google Play — BailaNow

Copia y pega cada bloque en **Google Play Console → Ficha de Play Store principal**.

---

## Nombre de la app (máx. 30 caracteres)
```
BailaNow: Baila con IA
```

## Descripción breve (máx. 80 caracteres)
```
Aprende a bailar con tu cámara, ritmo en vivo y ranking mundial. ¡A bailar! 💃
```

## Descripción completa (máx. 4000 caracteres)
```
💃🕺 BailaNow — Tu academia de baile latino con Inteligencia Artificial

Aprende a bailar bachata, salsa, reggaetón y kizomba desde casa, a tu ritmo y con un profe IA que te guía paso a paso. Enciende tu cámara, sigue al avatar y el sistema mide tu sincronización en tiempo real. ¡Como un videojuego, pero bailando de verdad!

🎯 SINCRONIZACIÓN INTELIGENTE
Nuestra IA analiza tus movimientos con tu cámara (sin enviar tu vídeo a ningún sitio) y te dice al instante cuánto te pareces al profe con un medidor de “MATCH %”. El avatar te corrige por voz: “¡marca más la cadera!”, “¡eso es, sigue!”.

🕺 PROFES IA POR GÉNERO
- Bachata sensual
- Salsa en línea
- Reggaetón urbano
- Kizomba
Cada profe te lleva de lo más básico a tu primera coreografía completa.

🎮 APRENDE JUGANDO
- Vidas, combos y estrellas
- Puntos y ranking mundial: compite con bailarines de todo el planeta 🌍
- Niveles: principiante, intermedio y más retos por desbloquear
- 9 pasos + 1 baile completo para subir de nivel

🗣️ EL PROFE TE HABLA
Instrucciones por voz en tu idioma, conteos del ritmo y ánimos constantes. Tú solo tienes que bailar y disfrutar.

📲 USA TU MÓVIL COMO CÁMARA
¿Bailas frente a la tele o el ordenador? Conecta el móvil como cámara con un código y muévete con espacio, viéndote en grande.

🎬 ESTUDIO COREOGRÁFICO
Crea tus propias coreografías: coloca bailarines en la pista, diseña recorridos y formaciones, añade música y comparte.

🔒 PRIVACIDAD PRIMERO
En las clases, el análisis de tu cámara se hace en tu dispositivo: solo se procesan los puntos de tu esqueleto para medir el ritmo, y ese vídeo no sale del móvil.
Si grabas un movimiento para tu coreografía, ese vídeo sí se guarda en tu cuenta, porque es la única forma de que puedas volver a verlo y usarlo. Tú decides cuándo grabar.

✨ ¿PARA QUIÉN ES?
- Para quien siempre quiso aprender a bailar y le da vergüenza
- Para mejorar tu técnica desde casa
- Para profesores y coreógrafos que quieren enseñar con tecnología
- Para divertirte solo o en pareja

Descarga BailaNow y empieza tu primera clase gratis. ¡El ritmo lo llevas dentro, nosotros te ayudamos a sacarlo! 💃🔥

bailanow.com
```

---

## Categoría
- **Principal:** Salud y bienestar  *(alternativa: Estilo de vida)*
- **Tipo de app:** Aplicaciones

## Etiquetas / palabras clave (para ASO)
```
bailar, clases de baile, aprender a bailar, bachata, salsa, reggaeton, kizomba,
academia de baile, coreografias, baile latino, fitness, ritmo
```

## Datos de contacto
- **Correo de soporte:** hola@bailanow.com
  > **No pongas `soporte@bailanow.com`**, que es lo que decía aquí antes y **no
  > existe**: comprobado contra Cloudflare Email Routing el 28/12/2026, la única
  > dirección encaminada es `hola@` → `solfamendez41@gmail.com`, y no hay regla
  > de recogida para el resto. Play **publica** este correo en la ficha y Google
  > lo usa para avisar al desarrollador, así que uno que rebota no es un detalle
  > cosmético. Si prefieres `soporte@`, créalo antes en Cloudflare → Email →
  > Routing y vuelve a cambiarlo aquí.
- **Sitio web:** https://www.bailanow.com
- **Política de privacidad:** https://www.bailanow.com/legal/privacidad
  > Con **`www`** desde el 28/12/2026, que es el host principal. La raíz
  > redirige con un 301 y Play la aceptaría, pero conviene declarar la URL
  > definitiva y no una que rebota a otra.

## Novedades de esta versión (Release notes v1.0)
```
🎉 ¡Primera versión de BailaNow!
- Clases con profes IA de bachata, salsa, reggaetón y kizomba
- Sincronización en vivo con tu cámara y medidor de MATCH %
- Ranking mundial, estrellas y niveles
- Usa el móvil como cámara para bailar frente a la tele
¡Gracias por bailar con nosotros! 💃
```

---

## 🔐 Sección "Seguridad de los datos" (Data safety)
**Las respuestas completas y comprobadas están en `ENVIAR-A-PLAY.md`.** Lo que había
aquí era **falso** y habría sido motivo de retirada: decía que no se sube vídeo ni
audio, y `MoveRecorder` sube el vídeo **con audio** al bucket `choreo-moves`.
Es verdad para las clases (`DanceStage`, `DanceSyncCamera` van con `audio: false` y
analizan en el dispositivo); es falso para el estudio coreográfico.

Desde el 26/12/2026 ese vídeo sí es **privado** (bucket cerrado, URLs firmadas,
cada cual solo alcanza lo suyo), así que se declara **recogido pero no
compartido**. Privado no es lo mismo que no subido: se sigue subiendo y hay que
declararlo.

## 🎚️ Clasificación de contenido (Content rating)
**No es PEGI 3.** Lo que había aquí ignoraba medio producto: la app tiene chat uno a
uno, muro social con contenido que suben los usuarios, match en discotecas y fichas
de locales de ocio nocturno. Eso obliga a declarar interacción entre usuarios y
contenido generado por usuarios, y sale **PEGI 12+ / Teen**. Declararlo de menos es
de lo que más rechazos provoca. Respuestas completas en `ENVIAR-A-PLAY.md`.

## 🖼️ Material gráfico que necesitas subir (recordatorio)
- **Icono:** 512×512 PNG (genera uno desde `assets-src/icon.svg` a 512px).
- **Gráfico destacado (Feature graphic):** 1024×500 PNG.
- **Capturas de teléfono:** 2–8, mínimo 1080px de ancho (haz capturas reales de la clase, el ranking y el estudio).
- (Opcional) Capturas de tablet.
