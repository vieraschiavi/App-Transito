// Cada cuenta guarda lo suyo en una base aparte del dispositivo, y la demo en otra. Así entrar a la
// demo nunca toca los legajos de una persona, y quien entre después con otro mail no ve los de la
// anterior. Acá solo se decide el nombre de la base; abrirla es cosa de js/db.js.

export const SUFIJO_DEMO = 'demo';

/** Huella corta y estable de un texto (no es criptográfica: solo sirve para nombrar la base). */
export function huellaCorta(texto) {
  let a = 5381;
  let b = 52711;
  for (const ch of String(texto ?? '')) {
    const c = ch.codePointAt(0);
    a = (Math.imul(a, 33) ^ c) >>> 0;
    b = (Math.imul(b, 31) + c) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

const claveDe = (email) => huellaCorta(String(email ?? '').trim().toLowerCase());

/**
 * Qué base le toca a una cuenta. La primera cuenta del dispositivo usa la base original (sufijo
 * vacío), para que quien ya tenía legajos los siga viendo. Las siguientes tienen la suya.
 * `cuentas` es el registro guardado: { huella del mail: sufijo }. No se guarda el mail.
 * @returns {{ sufijo: string, cuentas: object }} el registro devuelto es nuevo si hubo que anotar la cuenta
 */
export function baseParaCuenta(cuentas, usuario) {
  if (usuario?.demo) return { sufijo: SUFIJO_DEMO, cuentas };
  const registro = cuentas && typeof cuentas === 'object' && !Array.isArray(cuentas) ? cuentas : {};
  const clave = claveDe(usuario?.email);
  if (typeof registro[clave] === 'string') return { sufijo: registro[clave], cuentas: registro };
  const sufijo = Object.keys(registro).length === 0 ? '' : `c${clave}`;
  return { sufijo, cuentas: { ...registro, [clave]: sufijo } };
}
