-- ============================================================
-- Verificacion de locales: distinguir los reales de los sembrados
-- ============================================================
-- Madrid (27/12/2026) y Barcelona (27/12/2026) se aplicaron directos y no
-- dejaron fichero. Este recoge el metodo y la tanda de Valencia (28/12/2026)
-- para que la siguiente ciudad no empiece de cero.
--
-- POR QUE EXISTE: el catalogo mezcla locales reales con fichas sembradas como
-- muestra, y nada las distinguia. Es la misma familia que venues.rating (ver
-- CLAUDE.md): un dato de relleno que el resto del sistema trata como real. Con
-- el blog enlazando fichas, deja de ser cosmetico.
--
-- REGLA QUE NO SE NEGOCIA: no se borra ni una fila. Lo que no existe se OCULTA
-- con deleted_at, que es el mecanismo que ya respetan todas las listas, el
-- sitemap y seo-data. Se deshace poniendo la columna a null.

-- ------------------------------------------------------------
-- 1. La huella del local sembrado
-- ------------------------------------------------------------
-- Ninguna de estas senales prueba nada por si sola. Juntas, si: en las tres
-- ciudades revisadas, TODAS las fichas falsas las cumplian casi al completo y
-- ninguna real las cumplia todas.
--
--   a) Coordenadas en el centroide exacto de la ciudad -> salen de
--      resolveCityCoords(city), o sea del NOMBRE de la ciudad, no de una
--      direccion. Madrid 40.4168,-3.7038 - Barcelona 41.3851,2.1734 -
--      Valencia 39.4699,-0.3763.
--   b) Coordenadas en 0,0 -> el lote del 29/07/2026, el mismo del "Club
--      Tropicana" falso de Madrid.
--   c) Sin telefono (whatsapp null) y sin web.
--   d) Foto de relleno: picsum.photos o unsplash.
--   e) Sin reclamar (reclamado = false).
--   f) style vacio -> ademas de senal, es un fallo real: sin estilos la ficha
--      no sale en ningun filtro. Le pasaba a Azucar (Madrid), que es real.

select city, name, address,
  (lat, lng) as coords,
  whatsapp is null as sin_telefono,
  (coalesce(cover, image_url, '') like '%picsum%'
   or coalesce(cover, image_url, '') like '%unsplash%') as foto_relleno,
  coalesce(array_length(style, 1), 0) = 0 as sin_estilos,
  reclamado, verificado, created_at::date as alta
from venues
where city ilike '%<CIUDAD>%' and deleted_at is null
order by created_at, name;

-- ------------------------------------------------------------
-- 2. Lo que la consulta NO puede decidir
-- ------------------------------------------------------------
-- La huella senala a quien mirar; no dictamina. Cada ficha se busca en fuentes
-- independientes y se clasifica a mano. Tres trampas vistas en las tres
-- ciudades:
--
--   - CIRCULARIDAD. En Valencia, buscar los dos "Azucar" devolvio
--     bailanow.com como UNICA fuente. Nuestra propia web no confirma nada.
--     Al buscar, excluir el dominio propio.
--   - DUPLICADOS. No todo lo que no aparece es inventado: puede ser la misma
--     sala dos veces. Antilla Salsa Barcelona era un duplicado del Antilla
--     que ya estaba; los dos "Azucar" de Valencia, de Asucar (Patraix).
--     Se oculta la ficha repetida, no el club.
--   - "PUEDE ESTAR CERRADO" NO ES "NO EXISTE". Los tres dudosos de Barcelona
--     (Mojito, Catwalk, Parc del Forum) siguen visibles a proposito: esa
--     decision es del propietario, no de una consulta.
--
-- Y una regla de datos: solo se corrige lo que confirman VARIAS fuentes. A
-- Bailongu (Barcelona) no se le puso direccion porque salsavida dice Arago 231
-- y goandance Passatge d'Utset 11-13. Ante fuentes que no coinciden, no se
-- elige una.

-- ------------------------------------------------------------
-- 3. Valencia, 28/12/2026 -- 7 de 9 son reales
-- ------------------------------------------------------------
-- Valencia sale muy distinta a Madrid (4 de 13) y Barcelona (3 de 10): la
-- huella marcaba a los 9, y aun asi 7 existen. Confirma que la huella es un
-- filtro para mirar, no un veredicto.
--
-- Reales, con direccion confirmada por varias fuentes:
--   Asucar Valencia .......... Beat Nicolau Factor 12, Patraix (desde 2005)
--   La 57 Valencia ........... Campos Crespo 57
--   Sala Canal ............... Cami Vell del Saler 7 (mas de 40 anos)
--   Akuarela Playa ........... Eugenia Vines 152 (ojo: varias fuentes dicen
--                              que solo abre de junio a septiembre)
--   Noches de Salsa Valencia . Avinguda de l'Equador 69, Benicalap
--   La Bora Bora Valencia .... Gaspar Aguilar 17 (existe como "Bora Bora",
--                              sin el "La")
--   Tropicana Valencia ....... Carrer de l'Estret 16, ALGINET -- existe, pero
--                              NO esta en la ciudad: a unos 25 km. Se deja
--                              visible; cambiarle la ciudad es decision del
--                              propietario.
--
-- Ocultados (sin rastro en ninguna fuente independiente):
--   Azucar Rooftop ........... "Plaza del Ayuntamiento 5"
--   Azucar Club Valencia ..... "Calle del Mar 28"
-- Los dos son duplicados de Asucar con direcciones que no sostiene nadie.

-- ------------------------------------------------------------
-- 4. Como se aplica (plantilla)
-- ------------------------------------------------------------
-- Verificar. coalesce en address para no pisar una direccion que ya hubiera,
-- y el case en style para no pisar estilos existentes.
--
-- update venues set
--   verificado = true,
--   verificado_en = now(),
--   address = coalesce(address, '<direccion confirmada>'),
--   style = case when coalesce(array_length(style,1),0) = 0
--                then array['Salsa','Bachata'] else style end,
--   verificacion_nota = 'Verificado <fecha>: <que se confirmo y con que fuentes>.'
-- where id = '<uuid>';
--
-- Ocultar. La nota dice por que y como deshacerlo: dentro de seis meses nadie
-- se acordara de cual era la razon.
--
-- update venues set
--   deleted_at = now(),
--   verificado = false,
--   verificado_en = now(),
--   verificacion_nota = 'Ocultado <fecha>: <motivo>. Se deshace poniendo deleted_at a null.'
-- where id = '<uuid>';

-- ------------------------------------------------------------
-- 5. Que queda por revisar
-- ------------------------------------------------------------
-- OJO con la columna que se mira. "verificado is null" NO significa "sin
-- revisar": los dudosos que se dejaron visibles a proposito (El Son y Tropical
-- House en Madrid, Mojito, Catwalk y Parc del Forum en Barcelona) estan
-- juzgados y siguen en null, porque esa decision es del propietario. Lo que
-- distingue al que nadie ha mirado es que no tiene NOTA.
--
--   verificado = true   -> comprobado, existe
--   verificado = false  -> comprobado, no existe (y entonces va con deleted_at)
--   verificado is null + nota     -> mirado, decision pendiente del propietario
--   verificado is null + sin nota -> nadie lo ha mirado todavia

select city, country, count(*) as fichas,
  count(*) filter (where verificado) as verificados,
  count(*) filter (where verificado is null and verificacion_nota is not null) as en_duda,
  count(*) filter (where verificacion_nota is null) as sin_mirar
from venues
where deleted_at is null
group by city, country
having count(*) filter (where verificacion_nota is null) > 0
order by sin_mirar desc, city;

-- Dos cosas mas, pendientes y conocidas:
--   - Las fotos de relleno (picsum, unsplash) siguen en las fichas reales.
--   - city es texto libre y esta sucio: "Berlin" y "Berlin" con tilde,
--     "Madrid (Fuenlabrada)", filas que solo se diferencian en country.
--     Agrupar por city miente hasta que eso se normalice.
