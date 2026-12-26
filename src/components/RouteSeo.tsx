import React from 'react';
import { useLocation } from 'react-router-dom';
import { useSeo } from '../hooks/useSeo';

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
 * SOLO rutas que no se fijan su propio meta. Las que llaman a `useSeo` o
 * `usePageMeta` por su cuenta no aparecen en este mapa y mandan ellas.
 */
const META: Record<string, { title: string; description: string }> = {
  '/clases': {
    title: 'Clases de baile latino: bachata, salsa y kizomba | BailaNow',
    description: 'Encuentra clases de bachata, salsa y kizomba cerca de ti. Academias, profesores particulares y cursos para todos los niveles.',
  },
  '/marketplace': {
    title: 'Marketplace de servicios para bailar | BailaNow',
    description: 'Contrata DJs, bailarines, coreógrafos, fotógrafos y animación para tu evento. Servicios de baile latino con precios claros.',
  },
  '/mapa': {
    title: 'Mapa de locales y eventos de baile latino | BailaNow',
    description: 'Mira en el mapa las discotecas, academias y eventos de bachata, salsa y kizomba que tienes alrededor.',
  },
  '/radio': {
    title: 'Radio latina en directo: bachata, salsa y reguetón | BailaNow',
    description: 'Escucha emisoras de bachata, salsa, kizomba y reguetón en directo, gratis y sin descargar nada.',
  },
  '/comunidad': {
    title: 'Comunidad de baile latino | BailaNow',
    description: 'El tablón de la comunidad: anuncios, búsqueda de pareja de baile, quedadas y avisos de la escena latina.',
  },
  '/rutas': {
    title: 'Rutas de baile: dónde salir cada noche | BailaNow',
    description: 'Rutas por los mejores locales de baile latino, noche a noche, para no quedarte en casa sin plan.',
  },
  '/parejas': {
    title: 'Busca pareja de baile | BailaNow',
    description: 'Encuentra con quién bailar bachata, salsa o kizomba: pareja de baile por nivel, estilo y ciudad.',
  },
  '/retos': {
    title: 'Retos de baile | BailaNow',
    description: 'Participa en los retos de baile de la comunidad, comparte tu vídeo y descubre a quién seguir.',
  },
  '/live': {
    title: 'Directos de baile latino ahora mismo | BailaNow',
    description: 'Clases, sesiones y fiestas de baile latino retransmitidas en directo. Entra y baila desde donde estés.',
  },
  '/vendedores': {
    title: 'Vende tus servicios de baile | BailaNow',
    description: 'Date de alta como DJ, bailarín, profesor o fotógrafo y recibe encargos. Cobros y reservas gestionados.',
  },
  '/promocionate': {
    title: 'Promociona tu local o tu evento de baile | BailaNow',
    description: 'Llega a quien de verdad sale a bailar: promociona tu discoteca, academia o evento ante la comunidad latina.',
  },
  '/precios': {
    title: 'Planes para locales y academias | BailaNow',
    description: 'Planes de negocio para discotecas, academias y organizadores: ficha destacada, eventos y herramientas de gestión.',
  },
  '/negocios': {
    title: 'Planes para locales y academias | BailaNow',
    description: 'Planes de negocio para discotecas, academias y organizadores: ficha destacada, eventos y herramientas de gestión.',
  },
  '/explorar': {
    title: 'Explora el mundo del baile latino | BailaNow',
    description: 'Descubre locales, artistas, clases y eventos de bachata, salsa y kizomba cerca de ti.',
  },
};

const RouteSeo: React.FC = () => {
  const { pathname } = useLocation();
  // Sin la barra final, para que /clases y /clases/ no sean dos páginas
  // distintas a ojos de Google.
  const limpio = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const entrada = META[limpio];
  // `path` SIEMPRE, también sin entrada en el mapa. Dos motivos:
  //  1. `useSeo` depende de [title, description, path, image]: con todo
  //     indefinido el efecto no se repite al cambiar de ruta, así que el
  //     canonical se quedaba congelado en el de la primera carga. Las páginas
  //     sin meta propio declaraban canonical = https://bailanow.com/ — o sea,
  //     le decían a Google "esta página es en realidad la portada", que es
  //     pedirle que no la indexe. Lo detectó la prueba en navegador.
  //  2. Del resto solo escribe lo que recibe, así que una página con meta
  //     propio no se pisa nunca (su efecto corre después del de este componente).
  useSeo(entrada ? { ...entrada, path: limpio } : { path: limpio });
  return null;
};

export default RouteSeo;
