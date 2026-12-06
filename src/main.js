// ============================================================
//  main.js → arranque del juego
//
//  1. Carga los estilos.
//  2. Si es celular o tableta (o la ventana es muy angosta), muestra el aviso "solo computador".
//  3. Prende el fondo animado y el ciclo de dibujo, y abre el menú.
// ============================================================
import './style.css';
import { LITE, ES_TACTIL, URL_PAGINA } from './config.js';
import { $ } from './util.js';
import { iniciarMotor, usarFondo } from './motor.js';
import { crearFondo } from './fondo.js';
import { icono } from './graficos.js';
import { menu, marcarBloqueo } from './juego.js';

// en modo ligero se agrega la clase "lite" al body: el CSS quita brillos y sombras costosos
document.body.classList.toggle('lite', LITE);

// ---------- aviso "este juego se juega desde un computador" ----------
const bloqueo = $('#bloqueo');
bloqueo.innerHTML = `
  <div class="bloq-caja">
    <span class="bloq-icono">${icono.monitor}</span>
    <p class="kicker">Tu Taller · Juego</p>
    <h1>Este juego se juega desde un computador</h1>
    <p>Necesitas ratón y teclado. Pronto llegará la versión para celular y tableta.</p>
    <p class="bloq-nota">Si estás en un computador, agranda la ventana del navegador.</p>
    <a class="btn" href="${URL_PAGINA}">← Volver a la página</a>
  </div>`;

// ¿se bloquea? Celular o tableta táctil (sin ratón), o una ventana demasiado angosta o baja
const debeBloquear = () => (ES_TACTIL && window.innerWidth < 1100) || window.innerWidth < 640 || window.innerHeight < 420;

let bloqueado = null;
let empezo = false;
function revisarPantalla() {
  const si = debeBloquear();
  if (si === bloqueado) return;
  bloqueado = si;
  bloqueo.hidden = !si;
  $('#app').hidden = si;
  if (si) marcarBloqueo(true);
  else if (!empezo || document.body.dataset.volver === '1') { empezo = true; menu(); }
  // si se bloqueó en medio de una partida, al volver a agrandar la ventana se abre el menú
  document.body.dataset.volver = si ? '1' : '0';
}

usarFondo(crearFondo($('#fondo')));
iniciarMotor();
revisarPantalla();
window.addEventListener('resize', revisarPantalla);
