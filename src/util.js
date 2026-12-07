// ============================================================
//  util.js → funciones pequeñas que se usan en todo el juego
// ============================================================

// Atajo para buscar un elemento:  $('#id')  o  $('.clase', contenedor)
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

// Palabras clave: convierte **texto** en <b class="kw">texto</b> (las mismas negrillas de la página)
export const kw = (t) => String(t).replace(/\*\*(.+?)\*\*/g, '<b class="kw">$1</b>');

// Quita las marcas ** y cambia las comillas por &quot; (para usar el texto dentro de un atributo, como aria-label)
export const sinKw = (t) => String(t).replace(/\*\*/g, '').replace(/"/g, '&quot;');

// Mezcla una lista al azar (algoritmo de Fisher-Yates). Devuelve una copia, no cambia la original.
export function barajar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Generador de números "al azar" que siempre da la misma serie con la misma semilla
// (así la ciudad de la intro se ve igual cada vez)
export function azarFijo(semilla) {
  let s = semilla % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// localStorage dentro de try/catch: en modo privado o con el almacenamiento bloqueado, el juego sigue funcionando
const PREFIJO = 'tutallerJuego.';
export const almacen = {
  leer(clave, porDefecto) {
    try {
      const v = localStorage.getItem(PREFIJO + clave);
      return v === null ? porDefecto : JSON.parse(v);
    } catch (e) { return porDefecto; }
  },
  guardar(clave, valor) {
    try { localStorage.setItem(PREFIJO + clave, JSON.stringify(valor)); } catch (e) { /* sin almacenamiento: no pasa nada */ }
  },
};

// Número con separador de miles al estilo colombiano: 1250 → "1.250"
export const num = (n) => Math.round(n).toLocaleString('es-CO');

// ---------- ¿con qué se tocó la pantalla la última vez? ----------
// Se guarda el tipo de puntero del último "pointerdown": 'mouse' (ratón), 'touch' (dedo) o 'pen' (lápiz).
// Sirve para que en celular y tablet un toque elija la pieza (y otro toque la confirme),
// mientras que con el ratón todo sigue funcionando igual que antes.
let ultimoPuntero = 'mouse';
window.addEventListener('pointerdown', (e) => { ultimoPuntero = e.pointerType || 'mouse'; }, true);
export const esToque = () => ultimoPuntero === 'touch' || ultimoPuntero === 'pen';

// ¿la ventana es de celular o tablet? (menos de 1100 px de ancho)
export const esAngosto = () => window.matchMedia('(max-width: 1099.98px)').matches;
