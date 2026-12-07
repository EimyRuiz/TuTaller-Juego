// ============================================================
//  arrastre.js → hace que un elemento se pueda arrastrar con el ratón hasta uno o varios "destinos"
//
//  arrastrable(el, { destinos, alTocar, alSoltar })
//    destinos() → lista de elementos donde se puede soltar
//    alTocar()  → se llama al primer contacto (sirve para arrancar el tiempo / bonus)
//    alSoltar(destino) → se llama al soltar encima de un destino. Si devuelve true, la pieza se queda
//                        (quien llama decide qué hacer con ella); si devuelve false, la pieza vuelve a su lugar.
//  Un clic sin mover sigue funcionando como clic normal (alternativa sin arrastrar).
//  Funciona igual con el ratón y con el dedo (eventos "pointer"). En el CSS, las piezas llevan
//  touch-action: none → al arrastrar con el dedo la página NO se desplaza.
// ============================================================
import { esperar } from './motor.js';

export function arrastrable(el, { destinos, alTocar, alSoltar }) {
  const pos = { dx: 0, dy: 0 };
  let activo = false, inicio = null, movio = false;

  const mover = () => { el.style.transform = pos.dx || pos.dy ? `translate(${pos.dx}px, ${pos.dy}px)` : ''; };
  // ¿qué destino está debajo del puntero? (con un margen de 16 px para que sea fácil acertar)
  const bajo = (x, y) => destinos().find((d) => {
    const r = d.getBoundingClientRect();
    return x >= r.left - 16 && x <= r.right + 16 && y >= r.top - 16 && y <= r.bottom + 16;
  }) || null;

  function volver() {
    el.classList.add('volviendo');
    pos.dx = 0; pos.dy = 0; mover();
    esperar(380, () => el.classList.remove('volviendo'));
  }
  function reiniciar() { el.classList.remove('volviendo'); pos.dx = 0; pos.dy = 0; mover(); }

  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || e.button > 0) return;
    if (!e.isPrimary) return;                               // un segundo dedo no mueve la pieza
    if (alTocar) alTocar();
    activo = true; movio = false;
    inicio = { x: e.clientX - pos.dx, y: e.clientY - pos.dy, cx: e.clientX, cy: e.clientY };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!activo) return;
    if (!movio && Math.hypot(e.clientX - inicio.cx, e.clientY - inicio.cy) > 6) { movio = true; el.classList.add('arrastrando'); }
    if (!movio) return;
    pos.dx = e.clientX - inicio.x; pos.dy = e.clientY - inicio.y;
    mover();
    const d = bajo(e.clientX, e.clientY);
    destinos().forEach((x) => x.classList.toggle('cerca', x === d));
  });
  const soltar = (e) => {
    if (!activo) return;
    activo = false;
    el.classList.remove('arrastrando');
    destinos().forEach((x) => x.classList.remove('cerca'));
    if (!movio) return;                                     // fue un clic: lo maneja el evento "click"
    const d = e.type === 'pointerup' ? bajo(e.clientX, e.clientY) : null;
    if (!(d && alSoltar(d))) volver();
  };
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', soltar);
  // después de un arrastre, el navegador manda un "click": lo frenamos para que no cuente doble
  el.addEventListener('click', (e) => {
    if (movio) { movio = false; e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  return { volver, reiniciar };
}
