/**
 * Crea un error con código HTTP para lanzarlo con `throw`.
 * manejarErrores lo responde como `{ error: mensaje }` con ese status.
 *
 * @param {number} status  Código HTTP (404, 409...).
 * @param {string} mensaje Texto que verá el cliente.
 * @returns {Error & { status: number }}
 *
 * @example
 * throw crearError(404, "Cancha no encontrada");
 */
export const crearError = (status, mensaje) => {
  const error = new Error(mensaje);
  error.status = status;
  return error;
};
