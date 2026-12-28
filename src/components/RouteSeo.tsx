import React from 'react';
import { useLocation } from 'react-router-dom';
import { useSeo } from '../hooks/useSeo';
import META from '../seo/rutas-publicas.json';

/**
 * Título y descripción por ruta, en un solo sitio.
 *
 * WHY: 13 páginas públicas (clases, marketplace, mapa, radio, rutas…) no
 * ponían ningún meta propio, así que todas compartían el título genérico del
 * sitio. Para Google eso es contenido duplicado: compiten entre ellas y ninguna
 * dice de qué va. Se arregla aquí y no en cada fichero porque insertar un hook
 * en 13 componentes es justo la maniobra que ya tiró la aplicación una vez
 * (ver "Un hook mal colocado" en CLAUDE.md).
 *
 * El mapa vive en `src/seo/rutas-publicas.json` porque lo lee también
 * `scripts/gen-prerender.mjs`, que escribe estas mismas cabeceras en el HTML
 * del build. Dos copias se habrían separado en la primera edición.
 *
 * Las rutas que se fijan su propio meta con `useSeo` o `usePageMeta` mandan
 * ellas: aquí se saltan con `soloHtml` (ver abajo). El canonical sí se escribe
 * para TODAS, porque `usePageMeta` no lo pone.
 */
/**
 * `canonical` es opcional y solo se pone cuando dos rutas sirven la MISMA
 * página: `/negocios` y `/precios` son la misma, y sin esto competirían entre
 * ellas como contenido duplicado. El canonical decide cuál se indexa.
 */
/**
 * `soloHtml` marca las rutas cuyo meta YA lo fija su propio componente con
 * `useSeo`/`usePageMeta`. Ese texto está aquí por una razón distinta: el HTML
 * que sirve el servidor lo escribe `gen-prerender.mjs` en el build, y sin
 * entrada en este mapa esas diez páginas salían con el título genérico de la
 * portada. Eso no se ve en un navegador —React lo corrige al arrancar— pero sí
 * lo ven Google en su primera pasada y WhatsApp, que no ejecuta JavaScript
 * nunca: compartir /venues o /eventos enseñaba el título de la portada.
 *
 * Este componente las SALTA a propósito, para no pisar al componente ni
 * escribir dos veces lo mismo. El texto de aquí debe reflejar el del
 * componente; si cambias uno, cambia el otro.
 */
type Entrada = { title: string; description: string; canonical?: string; soloHtml?: boolean };
const MAPA = META as Record<string, Entrada>;

const RouteSeo: React.FC = () => {
  const { pathname } = useLocation();
  // Sin la barra final, para que /clases y /clases/ no sean dos páginas
  // distintas a ojos de Google.
  const limpio = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const enMapa = MAPA[limpio];
  const entrada = enMapa && !enMapa.soloHtml ? enMapa : undefined;
  // `path` SIEMPRE, también sin entrada en el mapa. Dos motivos:
  //  1. `useSeo` depende de [title, description, path, image]: con todo
  //     indefinido el efecto no se repite al cambiar de ruta, así que el
  //     canonical se quedaba congelado en el de la primera carga. Las páginas
  //     sin meta propio declaraban canonical = https://www.bailanow.com/ — o sea,
  //     le decían a Google "esta página es en realidad la portada", que es
  //     pedirle que no la indexe. Lo detectó la prueba en navegador.
  //  2. Del resto solo escribe lo que recibe, así que una página con meta
  //     propio no se pisa nunca (su efecto corre después del de este componente).
  useSeo(entrada
    ? { title: entrada.title, description: entrada.description, path: entrada.canonical ?? limpio }
    : { path: limpio });
  return null;
};

export default RouteSeo;
