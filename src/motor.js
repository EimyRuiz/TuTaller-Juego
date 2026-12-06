// ============================================================
//  motor.js → el "corazón" que late en cada cuadro
//
//  - Un solo ciclo requestAnimationFrame para todo el juego (sin tope de FPS).
//  - Temporizadores propios (esperar) que se DETIENEN en pausa y con la pestaña oculta,
//    así la intro y los retos no se adelantan mientras no miras.
//  - Contador de FPS si la dirección trae ?fps.
// ============================================================
import { MOSTRAR_FPS } from './config.js';

let tiempo = 0;          // milisegundos de juego (no avanza en pausa)
let ultimo = 0;          // momento del cuadro anterior
let rafId = 0;           // número del próximo cuadro pedido (0 = ninguno)
let enPausa = false;     // pausa del juego (tecla Esc)
let dibujarFondo = null; // función que dibuja el fondo animado

const tareas = new Set();     // temporizadores pendientes
const porCuadro = new Set();  // funciones que se llaman en cada cuadro (retos, contadores…)

// tiempo actual del juego, en milisegundos
export const ahora = () => tiempo;

// ejecuta fn después de "ms" milisegundos de juego. Devuelve una función para cancelarlo.
export function esperar(ms, fn) {
  const t = { ms, fn };
  tareas.add(t);
  return () => tareas.delete(t);
}

// registra una función que se llama en cada cuadro con dt (milisegundos desde el cuadro anterior)
export function cadaCuadro(fn) {
  porCuadro.add(fn);
  return () => porCuadro.delete(fn);
}

// cosas que hay que deshacer al cambiar de pantalla (por ejemplo, quitar eventos de teclado)
const limpiezas = new Set();
export function alLimpiar(fn) { limpiezas.add(fn); }

// borra todos los temporizadores y funciones de la pantalla anterior
export function limpiar() {
  tareas.clear();
  porCuadro.clear();
  limpiezas.forEach((fn) => fn());
  limpiezas.clear();
}

// pausa o reanuda el juego. La clase "pausado" congela las animaciones CSS.
export function pausar(si) {
  enPausa = si;
  actualizarClasePausa();
}
export const estaPausado = () => enPausa;

function actualizarClasePausa() {
  document.body.classList.toggle('pausado', enPausa || document.hidden);
}

export function usarFondo(fn) { dibujarFondo = fn; }

// ---------- contador de FPS ----------
let cajaFps = null;
const fps = { n: 0, desde: 0, peor: 0 };
if (MOSTRAR_FPS) {
  cajaFps = document.createElement('div');
  cajaFps.className = 'fps';
  document.body.appendChild(cajaFps);
}
function contarFps(t, dt) {
  if (!cajaFps) return;
  fps.n++;
  fps.peor = Math.max(fps.peor, dt);
  if (t - fps.desde >= 1000) {
    const valor = Math.round((fps.n * 1000) / (t - fps.desde));
    cajaFps.textContent = valor + ' FPS · mín ' + Math.round(1000 / Math.max(fps.peor, 1));
    fps.n = 0; fps.desde = t; fps.peor = 0;
  }
}

// ---------- el ciclo ----------
function cuadro(t) {
  const dtReal = t - ultimo;
  const dt = Math.min(dtReal, 100);   // si hubo un salto grande, no adelantamos todo de golpe
  ultimo = t;
  if (!enPausa) {
    tiempo += dt;
    // temporizadores: se revisa que la tarea siga existiendo (una tarea anterior pudo limpiar la pantalla)
    for (const tarea of [...tareas]) {
      if (!tareas.has(tarea)) continue;
      tarea.ms -= dt;
      if (tarea.ms <= 0) { tareas.delete(tarea); tarea.fn(); }
    }
    for (const fn of [...porCuadro]) if (porCuadro.has(fn)) fn(dt);
  }
  if (dibujarFondo) dibujarFondo(dt, enPausa);
  contarFps(t, dtReal);
  rafId = requestAnimationFrame(cuadro);
}

export function iniciarMotor() {
  ultimo = performance.now();
  fps.desde = ultimo;
  rafId = requestAnimationFrame(cuadro);
}

// pestaña oculta → se detiene todo (ahorra batería). Al volver, sigue donde iba.
document.addEventListener('visibilitychange', () => {
  actualizarClasePausa();
  if (document.hidden) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  } else if (!rafId) {
    ultimo = performance.now();
    rafId = requestAnimationFrame(cuadro);
  }
});
