// ============================================================
//  main.js → arranque del juego
//
//  1. Carga los estilos.
//  2. Marca el body con "lite" (modo ligero) y "tactil" (celular o tablet sin ratón).
//  3. Prende el fondo animado y el ciclo de dibujo, y abre el menú.
//  El juego se abre en cualquier equipo: computador, tablet o celular (ya no hay aviso de "solo computador").
// ============================================================
import './style.css';
import { LITE, ES_TACTIL } from './config.js';
import { $, esToque } from './util.js';
import { iniciarMotor, usarFondo } from './motor.js';
import { crearFondo } from './fondo.js';
import { desbloquearAudio } from './audio.js';
import { menu } from './juego.js';

// en modo ligero se agrega la clase "lite" al body: el CSS quita brillos y sombras costosos
document.body.classList.toggle('lite', LITE);
// equipo táctil sin ratón: el CSS esconde las teclas (Enter, 1–6…) que no sirven con el dedo
document.body.classList.toggle('tactil', ES_TACTIL);

// sonido: los navegadores de celular solo dejan sonar después de un toque.
// En cada toque se revisa (es muy liviano): si el audio estaba dormido, se despierta.
window.addEventListener('pointerdown', desbloquearAudio, true);
window.addEventListener('keydown', desbloquearAudio, true);

// una pulsación larga con el dedo sobre una pieza NO debe abrir el menú del navegador
// (copiar, guardar imagen…). Solo se bloquea con el dedo: con el ratón el clic derecho sigue igual.
const PIEZAS_TACTILES = '.carta-codigo, .zona-mod, .causa, .tablero, .herramienta, .carro-trabajo, .ficha, .orden-casillas, .pieza, .reto-zona, .sonda, .fus-medir, .btn-mantener';
document.addEventListener('contextmenu', (e) => {
  if (esToque() && e.target.closest && e.target.closest(PIEZAS_TACTILES)) e.preventDefault();
});

usarFondo(crearFondo($('#fondo')));
iniciarMotor();
menu();
