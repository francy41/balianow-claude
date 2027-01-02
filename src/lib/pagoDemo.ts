/**
 * Pago simulado: SOLO en desarrollo.
 *
 * Habia CINCO sitios con un boton «Pagar (Demo)» que completaba la
 * transaccion de verdad sin cobrar nada: reservas de local, entradas de
 * evento, compra en el marketplace, paquetes de clase y el carrito. No era
 * una pantalla de prueba escondida — se alcanzaba en produccion por tres
 * caminos distintos:
 *
 *   1. Sin `VITE_STRIPE_PUBLISHABLE_KEY` en el entorno, `getStripe()` devuelve
 *      null y TODOS caian ahi.
 *   2. Con la clave puesta, `VenueReservationModal` y `BuyServicesTab` exigen
 *      ademas `user`, asi que cualquier **reserva de invitado** —que es una
 *      funcion deliberada del producto— caia igual.
 *   3. `create-payment-intent` va con un `Promise.race` de 4-5 s y un `catch`
 *      vacio, asi que **un pico de latencia** bastaba para caer al boton.
 *
 * En `PaymentGateway` era peor: el comentario decia «Boton de simulacion
 * SIEMPRE visible para pruebas» y habia un enlace «Saltar» que se brincaba la
 * comprobacion de la pasarela a proposito.
 *
 * No habia costado dinero solo porque `reservations`, `tickets` y
 * `transactions` estan a 0 filas — el mismo golpe de suerte que con las
 * impresiones de anuncios, y la misma razon para cerrarlo AHORA.
 *
 * `import.meta.env.DEV` lo resuelve Vite **al construir**, asi que en el
 * paquete de produccion el bloque no esta oculto: se elimina. Se comprueba
 * buscando «(Demo)» en `dist/`.
 */
export const PAGO_DEMO_DISPONIBLE: boolean = import.meta.env.DEV;

/** Lo que se le dice a quien no puede pagar porque la pasarela no responde. */
export const AVISO_SIN_PASARELA =
  'Ahora mismo no se puede procesar el pago. Vuelve a intentarlo en unos minutos.';
