# Capturas para la ficha de Google Play

Pantallas **reales** de la app, 1080x1920 (lo que pide Play). Nada de montajes:
Google exige que las capturas representen la app de verdad y rechaza las que no.

| Fichero | Pantalla |
|---|---|
| `1-inicio.png` | Portada |
| `2-membresias.png` | Planes de BailaNow TV |
| `3-planes.png` | Planes Pareja y Familiar |
| `4-unete.png` | Alta de artistas, locales y partners |

Son cuatro; Play admite entre 2 y 8. **Para completar hasta 6–8, haz capturas desde tu
móvil** con la APK instalada (workflow "Build Android App"): el mapa, los eventos, el muro
y las fichas de artista necesitan datos de Supabase y desde el entorno de compilación no
se puede llegar a la base de datos, así que esas pantallas salen vacías.

Las capturas del móvil son además lo que mejor funciona en la ficha: se ve la app tal cual
la usará la gente.

## Regenerar estas cuatro
```bash
npm run build
node scripts/capturas-play.cjs
```
