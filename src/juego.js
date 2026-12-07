// ============================================================
//  juego.js → el flujo del juego, pantalla por pantalla
//
//   menú → intro → escáner → módulo → revisión → diagnóstico
//        → reparación A (caja de herramientas) → reparación B (ordenar) → mini reto → resultado
//
//  "E" guarda el estado de la partida (caso, vidas, puntos…).
//  mostrar() cambia la pantalla: borra la anterior, sus temporizadores y sus eventos.
//  Cada mini juego empieza con una tarjeta de INSTRUCCIONES (el tiempo no corre mientras se lee)
//  y su reloj / bonus arranca con el PRIMER TOQUE de una pieza.
//  Los puntos de cada paso solo se ganan acertando a la primera; los errores se explican siempre.
// ============================================================
import { CASOS, INDICADORES, MODULOS } from './casos.js';
import { PUNTOS, VIDAS, RANGOS, PASOS, URL_PAGINA, TIEMPOS_RETO, ES_TACTIL } from './config.js';
import { $, $$, kw, sinKw, barajar, almacen, num, esToque, esAngosto } from './util.js';
import { esperar, cadaCuadro, limpiar, pausar, estaPausado, ahora } from './motor.js';
import { sonar, sonidoActivo, alternarSonido } from './audio.js';
import { introHTML, DURACION_INTRO } from './intro.js';
import { iniciarReto } from './retos.js';
import { icono, carroContorno } from './graficos.js';
import { arrastrable } from './arrastre.js';
import { relojSVG, controlReloj, sonda } from './medicion.js';

const app = $('#app');

// textos que cambian según el equipo: T('texto con ratón y teclado', 'texto para el dedo')
// (en computador se ve exactamente el mismo texto de antes)
const T = (pc, tactil) => (ES_TACTIL ? tactil : pc);

// ícono de pausa (dos barras) para el botón que solo se ve en celular y tablet
const ICONO_PAUSA = '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><rect x="13" y="10" width="8" height="28" rx="2"/><rect x="27" y="10" width="8" height="28" rx="2"/></svg>';

// capa para ventanas encima del juego (pausa, pistas, instrucciones y detalle del código)
const capa = document.createElement('div');
capa.id = 'capa';
capa.hidden = true;
document.body.appendChild(capa);

// ---------- estado de la partida ----------
const E = {
  caso: null,          // el caso que se está jugando
  vidas: VIDAS,
  puntos: 0,
  pistasVistas: 0,     // cuántas pistas se han abierto (máximo PUNTOS.maxPistas)
  resaltar: false,     // la primera pista resalta el indicador que hay que mirar
  medio: false,        // el mini reto falló dos veces: carro "reparado a medias"
  inicioPaso: null,    // cuándo fue el PRIMER TOQUE del paso (null = todavía no se ha tocado nada)
  alEmpezar: null,     // función opcional que se llama en el primer toque (la usa el mini reto)
  pantalla: '',        // nombre de la pantalla actual
  codigoVisible: false,
  moduloVisto: false,  // ¿ya se resolvió el paso del módulo? (para mostrarlo en el detalle del código)
  conPista: false,     // ¿se puede pedir pista en esta pantalla?
  instr: null,         // instrucciones del mini juego actual (para volver a leerlas)
};

// ============================================================
//  Utilidades de pantalla
// ============================================================

// cambia la pantalla. Opciones: paso (para la barra de arriba), hud (mostrar barra), clase, pista,
// instr (instrucciones: si vienen, se abren apenas aparece la pantalla)
function mostrar(html, { paso = -1, hud = true, clase = '', pista = true, instr = null } = {}) {
  limpiar();                 // borra temporizadores y eventos de la pantalla anterior
  cerrarCapa(false);
  E.conPista = hud && pista;
  E.instr = instr;
  E.inicioPaso = null;       // el tiempo del paso arranca con el primer toque
  E.alEmpezar = null;
  app.innerHTML = (hud ? hudHTML(paso) : '') + `<main class="pantalla ${clase}">${html}</main>`;
  if (hud) conectarHud();
  window.scrollTo(0, 0);
  // si la pantalla tiene el aviso "Toca una pieza para empezar", después del primer toque muestra el bonus
  const corre = $('#ia-corre', app);
  if (corre && corre.dataset.bonus) {
    cadaCuadro(() => { if (E.inicioPaso !== null) corre.textContent = `Bonus de rapidez: +${bonus()}`; });
  }
  if (instr) abrirInstrucciones();
}

// el aviso que se ve mientras el tiempo está congelado
function avisoInicio(texto, conBonus = true, textoCorre = '¡El tiempo está corriendo!') {
  return `<p class="inicio-aviso entra" style="--i:2" id="inicio-aviso">
    <span class="ia-espera">⏸ ${texto}</span>
    <span class="ia-corre" id="ia-corre" ${conBonus ? 'data-bonus="1"' : ''}>${conBonus ? '' : textoCorre}</span>
  </p>`;
}

// primer toque de una pieza: aquí empieza a contar el tiempo (y el bonus)
function primerToque() {
  if (E.inicioPaso !== null) return;
  E.inicioPaso = ahora();
  const a = $('#inicio-aviso', app);
  if (a) a.classList.add('corriendo');
  if (E.alEmpezar) E.alEmpezar();
}

const corazones = () => Array.from({ length: VIDAS }, (_, i) =>
  `<span class="corazon ${i < E.vidas ? '' : 'perdido'}">${icono.corazon}</span>`).join('');

const pistasQuedan = () => Math.min(PUNTOS.maxPistas, E.caso ? E.caso.pistas.length : 0) - E.pistasVistas;

function hudHTML(paso) {
  const quedan = pistasQuedan();
  const c = E.caso;
  // tarjeta del código: siempre visible desde el paso del módulo (clic = ver el detalle)
  const barraCodigo = E.codigoVisible && paso >= 1
    ? `<button class="hud-codigo" id="btn-codigo" type="button" title="Ver el detalle del código">
        <b>${c.codigo}</b><span>${c.significado}</span><small>ver detalle</small></button>`
    : '';
  return `
  <header class="hud">
    <div class="hud-marca"><span class="marca-tri"></span><b>TU TALLER</b><em>Diagnóstico</em></div>
    <ol class="hud-pasos" aria-label="Pasos">
      ${PASOS.map((n, i) => `<li class="${i < paso ? 'hecho' : ''}${i === paso ? ' actual' : ''}"><b>${i < paso ? '✓' : i + 1}</b><span>${n}</span></li>`).join('')}
    </ol>
    <div class="hud-der">
      <div class="hud-vidas" id="vidas" aria-label="Vidas: ${E.vidas}">${corazones()}</div>
      <div class="hud-puntos"><small>Puntos</small><b id="puntos">${num(E.puntos)}</b></div>
      <button class="btn-mini" id="btn-instr" type="button" ${E.instr ? '' : 'disabled'} title="Volver a leer las instrucciones (el tiempo se detiene)" aria-label="Instrucciones">
        <span class="ico-i" aria-hidden="true">i</span><span>Instrucciones</span></button>
      <button class="btn-mini" id="btn-pista" type="button" ${E.conPista && (quedan > 0 || E.pistasVistas > 0) ? '' : 'disabled'} title="Ver una pista (cuesta ${PUNTOS.pista} puntos)" aria-label="Pista, quedan ${quedan}">
        ${icono.pista}<span>Pista (${quedan})</span><small>−${PUNTOS.pista}</small><b class="pista-n" aria-hidden="true">${quedan}</b></button>
      <!-- pausa con el dedo (en computador se pausa con Esc: este botón no se ve) -->
      <button class="btn-mini solo-icono btn-pausa" id="btn-pausa" type="button" title="Pausa" aria-label="Pausa">${ICONO_PAUSA}</button>
      <button class="btn-mini solo-icono" id="btn-sonido" type="button" aria-pressed="${sonidoActivo()}" title="Sonido" aria-label="Sonido">${sonidoActivo() ? icono.sonidoSi : icono.sonidoNo}</button>
    </div>
    ${barraCodigo}
  </header>`;
}

function conectarHud() {
  $('#btn-pista', app).addEventListener('click', abrirPista);
  $('#btn-instr', app).addEventListener('click', abrirInstrucciones);
  $('#btn-sonido', app).addEventListener('click', (e) => cambiarSonido(e.currentTarget));
  $('#btn-pausa', app).addEventListener('click', () => { if (capa.hidden && E.pantalla !== 'intro') abrirPausa(); });
  const bc = $('#btn-codigo', app);
  if (bc) bc.addEventListener('click', abrirCodigo);
}

function cambiarSonido(boton) {
  const si = alternarSonido();
  boton.setAttribute('aria-pressed', si);
  boton.innerHTML = (si ? icono.sonidoSi : icono.sonidoNo) + (boton.dataset.texto ? `<span>Sonido: ${si ? 'sí' : 'no'}</span>` : '');
}

// suma (o resta) puntos, actualiza la barra y muestra el número "flotando"
function sumar(n) {
  E.puntos = Math.max(0, E.puntos + n);
  const b = $('#puntos', app);
  if (!b) return;
  b.textContent = num(E.puntos);
  b.classList.remove('salta'); void b.offsetWidth; b.classList.add('salta');
  if (n !== 0) {
    const f = document.createElement('span');
    f.className = 'flotante ' + (n > 0 ? 'mas' : 'menos');
    f.textContent = (n > 0 ? '+' : '−') + Math.abs(n);
    b.parentElement.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  }
}

// bonus por rapidez: 30 puntos al primer toque, baja hasta 0 a los PUNTOS.bonusSeg segundos.
// Se cuenta desde el PRIMER TOQUE, y no avanza mientras hay una ventana abierta (pausa, pista…).
function bonus() {
  if (E.inicioPaso === null) return PUNTOS.bonusMax;
  const seg = (ahora() - E.inicioPaso) / 1000;
  return Math.round(PUNTOS.bonusMax * Math.max(0, 1 - seg / PUNTOS.bonusSeg));
}

// quita una vida: sonido, temblor y corazón que se rompe
function perderVida() {
  E.vidas = Math.max(0, E.vidas - 1);
  sonar.error();
  const v = $('#vidas', app);
  if (v) {
    const c = $$('.corazon', v)[E.vidas];
    if (c) c.classList.add('perdido', 'rompe');
    v.setAttribute('aria-label', 'Vidas: ' + E.vidas);
  }
  const m = $('.pantalla', app);
  m.classList.remove('tiembla'); void m.offsetWidth; m.classList.add('tiembla');
}

// mensaje de acierto o error con un botón opcional para seguir
// (si trae botón, el paso terminó: se quita el aviso del bonus)
function avisar(tipo, html, textoBoton, accion) {
  const a = $('#aviso', app);
  a.className = 'aviso ' + tipo + (textoBoton ? ' con-boton' : '');
  a.innerHTML = `<div class="aviso-caja entra"><div class="aviso-texto">${html}</div>${textoBoton ? `<button class="btn" type="button" data-principal id="seguir">${textoBoton} <kbd>Enter</kbd></button>` : ''}</div>`;
  if (textoBoton) {
    $('#seguir', a).addEventListener('click', () => { sonar.clic(); accion(); });
    const ia = $('#inicio-aviso', app);
    if (ia) ia.remove();
    E.instr = null;
    const bi = $('#btn-instr', app);
    if (bi) bi.disabled = true;
    a.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } else if (esAngosto() && tipo !== 'info') {
    // en celular y tablet el mensaje puede quedar abajo, fuera de la pantalla: se lleva a la vista
    // (los avisos "info" son solo recordatorios: no se mueve la pantalla)
    a.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

const MENOS_VIDA = '<span class="menos-vida">−1 vida</span>';

// si ya no quedan vidas, el aviso lleva directo al resultado
const seguirOFin = (texto, accion) => (E.vidas > 0 ? [texto, accion] : ['Ver resultado', () => resultado(false)]);

// lecturas de la revisión en una lista neutral (sin colores de bien/mal)
function lecturasHTML(abierta = true) {
  const c = E.caso;
  return `<details class="lecturas entra" style="--i:2" ${abierta ? 'open' : ''}>
    <summary>Tus lecturas de la revisión</summary>
    <ul>${INDICADORES.map((ind) => `<li class="${E.resaltar && ind.id === c.clave ? 'resaltado' : ''}" data-id="${ind.id}">${icono[ind.id]}<b>${ind.nombre}:</b> <span>${kw(c.lecturas[ind.id])}</span></li>`).join('')}</ul>
  </details>`;
}

// aplica el resaltado de la pista a lo que haya en pantalla (mediciones o lista de lecturas)
function aplicarResaltado() {
  if (!E.resaltar || !E.caso) return;
  $$(`[data-id="${E.caso.clave}"]`, app).forEach((el) => el.classList.add('resaltado'));
}

// ============================================================
//  Capas (ventanas): pausa, pistas, instrucciones y detalle del código
//
//  ¿Por qué salía la pantalla NEGRA al pedir pista? La regla de pausa congelaba TODAS las
//  animaciones de la página, también la animación de entrada de esta ventana. Esa animación
//  empezaba en opacidad 0, así que la ventana quedaba invisible encima de un fondo casi negro.
//  Ahora: la pausa solo congela lo que está dentro de #app, la ventana no depende de ninguna
//  animación para verse y el fondo es oscuro pero translúcido.
// ============================================================
function abrirCapa(html) {
  capa.innerHTML = `<div class="capa-fondo" title="Cerrar"></div><div class="capa-caja" role="dialog" aria-modal="true">${html}</div>`;
  capa.hidden = false;
  pausar(true);              // mientras la capa está abierta, el tiempo del juego se detiene
  // clic fuera de la tarjeta = cerrar
  $('.capa-fondo', capa).addEventListener('click', () => cerrarCapa());
  // todos los botones "Entendido" / "Continuar" cierran la ventana
  $$('[data-cerrar]', capa).forEach((b) => b.addEventListener('click', () => cerrarCapa()));
  const b = $('[data-capa-principal]', capa);
  if (b) b.focus({ preventScroll: true });
}
function cerrarCapa(seguir = true) {
  if (capa.hidden) return;
  capa.hidden = true;
  capa.innerHTML = '';
  if (seguir) pausar(false);
}

const BOTON_ENTENDIDO = (texto = 'Entendido') =>
  `<div class="capa-botones"><button class="btn btn-grande btn-entendido" type="button" data-capa-principal data-cerrar>${texto} <kbd>Enter</kbd></button></div>`;

function abrirPausa() {
  abrirCapa(`
    <p class="kicker">Juego en pausa</p>
    <h2>Pausa</h2>
    <p>${T('El tiempo está detenido. Cierra esta ventana con <kbd>Enter</kbd>, <kbd>Esc</kbd> o un clic afuera.', 'El tiempo está detenido. Toca <b>Continuar</b> o fuera de esta ventana para seguir.')}</p>
    <div class="capa-botones">
      <button class="btn btn-grande btn-entendido" type="button" data-capa-principal data-cerrar>Continuar <kbd>Enter</kbd></button>
      <button class="btn btn-sec" type="button" id="c-menu">Salir al menú</button>
    </div>`);
  $('#c-menu', capa).addEventListener('click', () => { cerrarCapa(); menu(); });
}

// instrucciones del mini juego: qué hacer, qué NO tocar y cuánto tiempo hay
function abrirInstrucciones() {
  const I = E.instr;
  if (!I) return;
  abrirCapa(`
    <p class="kicker">Instrucciones · el tiempo no corre mientras lees</p>
    <h2>${I.titulo}</h2>
    <div class="instr">
      <div class="instr-bloque"><h3>Qué hacer</h3><ul>${I.hacer.map((t) => `<li>${t}</li>`).join('')}</ul></div>
      <div class="instr-bloque instr-no"><h3>No toques</h3><ul>${I.no.map((t) => `<li>${t}</li>`).join('')}</ul></div>
    </div>
    <p class="instr-tiempo">⏱ ${I.tiempo}</p>
    ${BOTON_ENTENDIDO()}`);
}

// detalle del código (al tocar la tarjeta de arriba)
function abrirCodigo() {
  const c = E.caso;
  abrirCapa(`
    <p class="kicker">Código de falla</p>
    <h2><span class="chip chip-codigo grande">${c.codigo}</span></h2>
    <p class="capa-texto">${c.significado}.</p>
    ${E.moduloVisto
      ? `<p class="capa-texto"><b>Módulo:</b> ${c.modulo} (${MODULOS[c.modulo].full.toLowerCase()}). ${c.porQueModulo}</p>`
      : '<p class="nota">¿Es del TCM o del ECM? Eso lo decides tú en este paso.</p>'}
    ${BOTON_ENTENDIDO()}`);
}

// Pistas: máximo 2 por partida y cada una cuesta puntos. La primera también resalta la zona que hay que revisar.
function abrirPista() {
  if (!E.conPista || !E.caso) return;
  const c = E.caso;
  const total = Math.min(PUNTOS.maxPistas, c.pistas.length);
  let nueva = false;
  if (E.pistasVistas < total) {
    E.pistasVistas++;
    nueva = true;
    sumar(-PUNTOS.pista);
    sonar.revelar();
    if (E.pistasVistas === 1) { E.resaltar = true; aplicarResaltado(); }
    const lbl = $('#btn-pista span', app);
    if (lbl) lbl.textContent = `Pista (${pistasQuedan()})`;
    const n = $('#btn-pista .pista-n', app);   // numerito que se ve en celular y tablet angosta
    if (n) n.textContent = pistasQuedan();
  }
  const zona = INDICADORES.find((i) => i.id === c.clave).nombre;
  const quedan = pistasQuedan();
  abrirCapa(`
    <p class="kicker">${icono.pista} Pista ${E.pistasVistas} de ${total}</p>
    <h2>Pistas del caso</h2>
    <ol class="lista-pistas">${c.pistas.slice(0, E.pistasVistas).map((p, i) => `<li class="${nueva && i === E.pistasVistas - 1 ? 'nueva' : ''}">${kw(p)}</li>`).join('')}</ol>
    <p class="pista-zona">Zona a revisar con atención: <b class="kw">${zona}</b> <span class="nota">(queda resaltada en la revisión y en tus lecturas)</span></p>
    <p class="nota">${quedan ? `Te queda ${quedan} pista. Cuesta ${PUNTOS.pista} puntos.` : 'Ya usaste las 2 pistas de esta partida.'} El tiempo está detenido.</p>
    ${BOTON_ENTENDIDO()}`);
}

// ============================================================
//  Teclado: Enter = botón principal, 1–6 = opciones, Esc = saltar / pausa / cerrar
// ============================================================
window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || (e.repeat && e.key !== 'Enter')) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!capa.hidden) { cerrarCapa(); return; }
    if (E.pantalla === 'intro') { escaner(); return; }
    if (['menu', 'resultado'].includes(E.pantalla)) return;
    abrirPausa();
    return;
  }
  // con una ventana abierta: Enter = su botón principal ("Entendido" / "Continuar")
  if (!capa.hidden) {
    const enfocado = document.activeElement;
    const enBotonCapa = enfocado && capa.contains(enfocado) && enfocado.matches('button, a');
    if (e.key === 'Enter' && !enBotonCapa && !e.repeat) {
      const p = $('[data-capa-principal]', capa);
      if (p) { e.preventDefault(); p.click(); }
    }
    return;
  }
  if (estaPausado()) return;
  const enfocado = document.activeElement;
  const enBoton = enfocado && enfocado !== document.body && enfocado.matches('button, a, [role="button"], input');
  if (e.key === 'Enter' && !enBoton && !e.repeat) {
    const p = $$('[data-principal]', app).find((b) => !b.disabled && b.offsetParent !== null);
    if (p) { e.preventDefault(); p.click(); }
  }
  if (/^[1-6]$/.test(e.key)) {
    const b = $(`[data-num="${e.key}"]:not([disabled])`, app);
    if (!b) return;
    e.preventDefault();
    // data-foco: la tecla solo pone el foco (por ejemplo, en una sonda que hay que MANTENER con Enter)
    if (b.hasAttribute('data-foco')) {
      const f = b.matches('button') ? b : ($('button:not(.medido)', b) || $('button', b));
      if (f) f.focus();
    } else b.click();
  }
});

// Con el ratón, después de un clic el botón suelta el foco: así Enter siempre activa el botón principal
// (con el teclado, usando Tab, el foco se mantiene normal). e.detail > 0 = fue un clic de ratón.
window.addEventListener('click', (e) => {
  if (e.detail > 0 && document.activeElement && document.activeElement.matches('#app button')) document.activeElement.blur();
});

// ============================================================
//  MENÚ
// ============================================================
export function menu() {
  E.pantalla = 'menu';
  const record = almacen.leer('record', 0);
  const mejor = almacen.leer('mejorRango', -1);
  const rango = RANGOS[mejor];
  mostrar(`
  <section class="menu">
    <div class="menu-izq">
      <p class="kicker entra">Tu Taller · Juego de diagnóstico</p>
      <h1 class="menu-titulo entra" style="--i:1">Taller de <span>diagnóstico</span></h1>
      <p class="menu-sub entra" style="--i:2">Un RS 6 Avant GT llega en grúa con la luz del motor encendida. Lee el código, interpreta las lecturas y decide: ¿es el <b class="kw">TCM</b> o el <b class="kw">ECM</b>?</p>
      <div class="menu-acciones entra" style="--i:3">
        <button class="btn btn-grande" type="button" data-principal id="jugar">${icono.jugar} Jugar <kbd>Enter</kbd></button>
        <button class="btn btn-sec" type="button" id="como" aria-expanded="false">Cómo se juega</button>
        <button class="btn btn-sec" type="button" id="sonido-menu" data-texto="1" aria-pressed="${sonidoActivo()}">${sonidoActivo() ? icono.sonidoSi : icono.sonidoNo}<span>Sonido: ${sonidoActivo() ? 'sí' : 'no'}</span></button>
      </div>
      <div class="menu-record entra" style="--i:4">
        <div><small>Récord</small><b>${num(record)}</b></div>
        <div><small>Mejor rango</small><b>${rango ? rango.nombre : '—'}</b>${rango ? `<span class="estrellas">${'★'.repeat(rango.estrellas)}<i>${'★'.repeat(3 - rango.estrellas)}</i></span>` : ''}</div>
      </div>
      <ol class="menu-como" id="panel-como" hidden>
        <li><b>Escáner:</b> lee el código de falla.</li>
        <li><b>Módulo:</b> arrastra el código a la caja (TCM) o al motor (ECM) del carro.</li>
        <li><b>Revisión:</b> mide con la sonda (mantenla 1,5 s): voltaje, fusibles, aceite y red CAN. Nadie te dice qué está mal: <b>interpreta los relojes</b> (¡ojo con las pistas falsas!).</li>
        <li><b>Diagnóstico:</b> arrastra la causa al tablero (4 opciones, 2 intentos).</li>
        <li><b>Reparación:</b> lleva al carro las 2 acciones correctas, ordénalas como en un taller y supera el mini reto (25–30 s, con un reintento).</li>
        <li>Cada mini juego empieza con sus <b>instrucciones</b>: el tiempo no corre mientras lees, solo desde tu <b>primer toque</b>.</li>
        <li>Tienes <b>3 vidas</b>. Solo ganas los puntos de un paso si aciertas <b>a la primera</b>. Máximo <b>${PUNTOS.maxPistas} pistas</b> de ${PUNTOS.pista} puntos.</li>
        <li class="solo-teclado">Teclas: <kbd>Enter</kbd> avanzar · <kbd>1</kbd>–<kbd>6</kbd> elegir · <kbd>Esc</kbd> pausa o cerrar ventana.</li>
        <li class="solo-tactil">Con el dedo: arrastra las piezas, o <b>toca la pieza y después el destino</b>. El botón <b>⏸</b> de arriba pausa el juego.</li>
      </ol>
    </div>
    <div class="menu-der entra" style="--i:2" aria-hidden="true">
      <div class="holo-carro">${carroContorno()}<div class="holo-base"></div></div>
      <div class="holo-chips"><span>${icono.engranaje} TCM</span><span>${icono.chip} ECM</span></div>
    </div>
    <footer class="menu-pie">
      <a href="${URL_PAGINA}">← Volver a la página</a>
      <span>Hecho por Eimy Ruiz · Aprendiz SENA · ADSO</span>
      <span>Códigos de referencia educativa: pueden variar según el modelo.</span>
    </footer>
  </section>`, { hud: false, clase: 'p-menu' });

  $('#jugar', app).addEventListener('click', () => { sonar.clic(); nuevaPartida(); intro(); });
  $('#como', app).addEventListener('click', (e) => {
    const p = $('#panel-como', app);
    p.hidden = !p.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!p.hidden));
  });
  $('#sonido-menu', app).addEventListener('click', (e) => cambiarSonido(e.currentTarget));
}

// elige un caso al azar, con prioridad a uno distinto del anterior
function nuevaPartida() {
  const anterior = almacen.leer('ultimoCaso', '');
  const opciones = CASOS.filter((c) => c.codigo !== anterior);
  E.caso = opciones[Math.floor(Math.random() * opciones.length)];
  almacen.guardar('ultimoCaso', E.caso.codigo);
  E.vidas = VIDAS;
  E.puntos = 0;
  E.pistasVistas = 0;
  E.resaltar = false;
  E.medio = false;
  E.codigoVisible = false;
  E.moduloVisto = false;
}

// ============================================================
//  1. INTRO
// ============================================================
function intro() {
  E.pantalla = 'intro';
  mostrar(introHTML(), { hud: false, clase: 'p-intro' });
  $('#saltar', app).addEventListener('click', () => { sonar.clic(); escaner(); });
  esperar(DURACION_INTRO, escaner);
}

// ============================================================
//  2. ESCÁNER
// ============================================================
function escaner() {
  E.pantalla = 'escaner';
  const c = E.caso;
  const MODS = ['ECM', 'TCM', 'ABS', 'BCM', 'SRS'];
  // si el código es de comunicación (U0100 / U0101), ese módulo "no responde"
  const mudo = c.codigo.startsWith('U') ? c.modulo : '';
  const volt = (c.lecturas.bateria.match(/\d+,\d+ V/) || ['12,6 V'])[0];   // el primer voltaje de la lectura
  const lineas = [
    'Conectando al puerto OBD-II…',
    'Voltaje en el conector: ' + volt,
    'Buscando módulos en la red CAN…',
    ...MODS.map((m) => m + (m === mudo ? ' · sin respuesta ✕' : ' · responde ✓')),
    'Leyendo códigos guardados…',
    '1 código encontrado.',
  ];
  mostrar(`
  <section class="escaner">
    <div class="esc-equipo entra">
      <div class="esc-pantalla">
        <div class="esc-cab"><span>ESCÁNER OBD-II</span><span class="esc-led"></span></div>
        <div class="esc-carro">${carroContorno()}<div class="esc-barrido"></div></div>
        <div class="esc-modulos">${MODS.map((m) => `<span data-m="${m}">${m}</span>`).join('')}</div>
        <div class="esc-barra"><i id="barra"></i></div>
      </div>
      <div class="esc-mango"><span></span><span></span><span></span></div>
    </div>
    <div class="esc-lado">
      <p class="kicker entra">Paso 1 · Escáner</p>
      <h2 class="titulo-paso entra" style="--i:1">Lectura del carro</h2>
      <ul class="esc-log" id="log" aria-live="polite"></ul>
      <button class="btn btn-sec" type="button" id="rapido" data-principal>Ver el código ya <kbd>Enter</kbd></button>
      <div class="esc-resultado" id="resultado" hidden>
        <small>Código detectado</small>
        <div class="esc-codigo">${c.codigo}</div>
        <p>${c.significado}</p>
        <button class="btn" type="button" data-principal id="seguir">Continuar <kbd>Enter</kbd></button>
      </div>
    </div>
  </section>`, { paso: 0, pista: false });

  const log = $('#log', app), barra = $('#barra', app);
  let i = 0;
  // escribe una línea del registro
  function escribir() {
    const t = lineas[i];
    const li = document.createElement('li');
    li.textContent = '> ' + t;
    if (t.includes('✕')) li.className = 'mal';
    log.appendChild(li);
    const m = MODS.find((x) => t.startsWith(x + ' ·'));
    if (m) $(`[data-m="${m}"]`, app).classList.add(m === mudo ? 'mudo' : 'ok');
    i++;
    barra.style.width = ((i / lineas.length) * 100).toFixed(0) + '%';
    sonar.bip();
  }
  function siguiente() {
    escribir();
    if (i < lineas.length) esperar(380, siguiente);
    else esperar(350, revelar);
  }
  function revelar() {
    $('#rapido', app).remove();
    $('.esc-equipo', app).classList.add('listo');
    const r = $('#resultado', app);
    r.hidden = false;
    r.classList.add('entra');
    if (esAngosto()) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });   // en celular queda abajo
    E.codigoVisible = true;
    sonar.escaneo();
    $('#seguir', app).addEventListener('click', () => { sonar.clic(); elegirModulo(); });
  }
  // "Ver el código ya": escribe todo de una vez
  $('#rapido', app).addEventListener('click', () => {
    limpiar();
    while (i < lineas.length) escribir();
    revelar();
  });
  esperar(500, siguiente);
}

// texto de tiempo que se repite en las instrucciones de los pasos con bonus
const TIEMPO_BONUS = `Sin límite de tiempo. El bonus de rapidez (hasta +${PUNTOS.bonusMax}) dura ${PUNTOS.bonusSeg} s y empieza con tu primer toque. Con una ventana abierta (pausa, pista o estas instrucciones) el tiempo se detiene.`;

// ============================================================
//  3. MÓDULO: arrastrar la tarjeta del código a la zona del carro (caja = TCM, motor = ECM)
// ============================================================
function elegirModulo() {
  E.pantalla = 'modulo';
  const c = E.caso;
  mostrar(`
  <section class="paso">
    <header class="paso-cab">
      <p class="kicker entra">Paso 2 · Módulo</p>
      <h2 class="titulo-paso entra" style="--i:1">Lleva el código al módulo que guarda la falla</h2>
      ${avisoInicio('Toca la tarjeta del código para empezar')}
    </header>
    <div class="mod-juego entra" style="--i:3">
      <div class="mod-origen">
        <button class="carta-codigo" id="carta" type="button" aria-label="Tarjeta del código ${c.codigo}">
          <small>Código</small><b>${c.codigo}</b><span>${c.significado}</span><em>${T('Arrástrala al carro ➜', 'Arrástrala o tócala ➜')}</em>
        </button>
      </div>
      <div class="mod-carro"><div class="mod-lienzo">
        ${carroContorno()}
        ${['TCM', 'ECM'].map((m, i) => `
          <button class="zona-mod zona-${m.toLowerCase()}" type="button" data-num="${i + 1}" data-m="${m}" aria-label="${m}: ${MODULOS[m].full}">
            <kbd>${i + 1}</kbd><span class="zm-icono">${m === 'TCM' ? icono.engranaje : icono.chip}</span>
            <b>${m}</b><em>${m === 'TCM' ? 'Caja' : 'Motor'}</em>
          </button>`).join('')}
      </div></div>
    </div>
    <div class="mod-info entra" style="--i:4">
      ${['TCM', 'ECM'].map((m) => `<p><b>${m}</b> · ${MODULOS[m].full}: ${kw(MODULOS[m].texto)}</p>`).join('')}
    </div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, {
    paso: 1,
    instr: {
      titulo: 'Paso 2 · ¿TCM o ECM?',
      hacer: [
        'Arrastra la <b>tarjeta del código</b> hasta la zona del carro que guarda esa falla: <b>caja (TCM)</b> o <b>motor (ECM)</b>.',
        T('Sin arrastrar: haz clic en una zona del carro, o usa las teclas <kbd>1</kbd> (TCM) y <kbd>2</kbd> (ECM).', 'Sin arrastrar: <b>toca la tarjeta</b> y después <b>toca la zona</b> del carro.'),
        'Si dudas, toca la tarjeta del código de arriba para ver su significado.',
      ],
      no: ['No sueltes la tarjeta al azar: si eliges el módulo equivocado pierdes <b>1 vida</b>.'],
      tiempo: TIEMPO_BONUS,
    },
  });

  const carta = $('#carta', app);
  const zonas = $$('.zona-mod', app);
  let hecho = false;

  function elegir(m) {
    if (hecho) return;
    hecho = true;
    primerToque();
    E.moduloVisto = true;
    carta.disabled = true;
    carta.classList.remove('elegida');
    zonas.forEach((z) => { z.disabled = true; z.classList.remove('esperando'); });
    zonas.find((z) => z.dataset.m === c.modulo).classList.add('bien');
    if (m === c.modulo) {
      sumar(PUNTOS.modulo + bonus());
      sonar.acierto();
      avisar('bien', `<b>¡Correcto! Es el ${c.modulo}.</b> ${c.porQueModulo}`, 'Revisar el carro', revision);
    } else {
      zonas.find((z) => z.dataset.m === m).classList.add('mal');
      perderVida();
      avisar('mal', `<b>No: es el ${c.modulo}.</b> ${c.porQueModulo} ${MENOS_VIDA}`, ...seguirOFin('Seguir con el ' + c.modulo, revision));
    }
  }

  // arrastrar la tarjeta hasta una zona
  arrastrable(carta, {
    destinos: () => zonas,
    alTocar: primerToque,
    alSoltar: (d) => { elegir(d.dataset.m); return true; },
  });
  // clic en la tarjeta: queda "en la mano" y las zonas se iluminan (después, clic en una zona)
  carta.addEventListener('click', () => {
    if (hecho) return;
    primerToque();
    const si = !carta.classList.contains('elegida');
    carta.classList.toggle('elegida', si);
    zonas.forEach((z) => z.classList.toggle('esperando', si));
    sonar.clic();
  });
  avisoGirar($('.mod-carro', app));
  zonas.forEach((z) => z.addEventListener('click', () => {
    // con el dedo hay que tocar primero la tarjeta (así un toque sin querer no cuesta una vida)
    if (esToque() && !carta.classList.contains('elegida') && !hecho) {
      carta.classList.remove('rechazo'); void carta.offsetWidth; carta.classList.add('rechazo');
      avisar('info', 'Primero <b>toca la tarjeta del código</b> y después la zona del carro.');
      return;
    }
    elegir(z.dataset.m);
  }));
}

// ============================================================
//  4. REVISIÓN con relojes de medición: hay que MANTENER la sonda ~1,5 s en cada medición.
//     Las marcas de los relojes son neutrales: el jugador interpreta los valores.
// ============================================================
const fmt = (v, d = 1) => v.toFixed(d).replace('.', ',');
const TEXTO_FUSIBLE = {
  ok: { lcd: '0,1 Ω', txt: 'Continuidad estable.' },
  flojo: { lcd: '0,1 Ω', txt: 'Hay continuidad, pero el fusible se mueve en su base.' },
  intermitente: { lcd: '0,1 Ω', txt: 'La continuidad va y viene (a ratos marca OL = circuito abierto).' },
};

function revision() {
  E.pantalla = 'revision';
  const c = E.caso;
  const m = c.medidas;
  const aceiteNombre = c.modulo === 'TCM' ? 'ATF · aceite de la caja' : 'Aceite del motor';
  const modos = [['reposo', 'En reposo'], ['motor', 'Motor encendido']];
  if (m.bateria.arranque != null) modos.push(['arranque', 'Al dar arranque']);
  const btnSonda = (n) => `<button class="sonda" type="button" data-num="${n}" data-foco><span class="sonda-aro" aria-hidden="true"></span><span class="sonda-txt">Mantén para medir</span></button>`;
  const marca = '<span class="ind-marca">Zona sugerida por la pista</span>';

  mostrar(`
  <section class="paso paso-rev">
    <header class="paso-cab">
      <p class="kicker entra">Paso 3 · Revisión</p>
      <h2 class="titulo-paso entra" style="--i:1">Mide el estado del carro</h2>
      ${avisoInicio('Mantén una sonda para empezar a medir', false, 'Midiendo · sin límite de tiempo')}
    </header>
    <div class="mediciones">
      <article class="med-tarjeta entra" style="--i:3" data-id="bateria">
        <header class="med-cab">${icono.bateria}<b>Batería</b><kbd>1</kbd></header>
        <div class="med-modos" role="group" aria-label="Modo de medición">
          ${modos.map(([id, t], k) => `<button class="med-modo ${k === 0 ? 'activo' : ''}" type="button" data-modo="${id}" aria-pressed="${k === 0}">${t}</button>`).join('')}
        </div>
        ${relojSVG({ min: 8, max: 16, marcas: [8, 10, 12, 14, 16], unidad: 'V', titulo: 'VOLTAJE' })}
        ${btnSonda(1)}
        <p class="med-estado">Elige el modo y mide en cada uno.</p>
        <p class="med-detalle"></p>${marca}
      </article>
      <article class="med-tarjeta entra" style="--i:4" data-id="fusibles">
        <header class="med-cab">${icono.fusibles}<b>Fusibles</b><kbd>2</kbd></header>
        <p class="med-nota">Continuidad: mantén la sonda sobre cada fusible.</p>
        <div class="fus-fila" data-num="2" data-foco>
          ${m.fusibles.map((f, k) => `
            <button class="fus-medir" type="button" data-k="${k}" aria-label="Fusible ${f.n}, ${f.uso}, ${f.a} amperios: mantén para medir">
              <span class="fus-cuerpo ${f.a === 10 ? 'f-rojo' : f.a === 20 ? 'f-amarillo' : 'f-azul'}">${f.a}A</span>
              <b>${f.n}</b><small>${f.uso}</small>
              <span class="fus-lcd">---</span>
              <span class="sonda-aro" aria-hidden="true"></span>
            </button>`).join('')}
        </div>
        <p class="med-estado">0 de ${m.fusibles.length} medidos.</p>
        <p class="med-detalle"></p>${marca}
      </article>
      <article class="med-tarjeta entra" style="--i:5" data-id="aceite">
        <header class="med-cab">${icono.aceite}<b>${aceiteNombre}</b><kbd>3</kbd></header>
        <div class="aceite-medidas">
          ${relojSVG({ min: 0, max: 150, marcas: [0, 30, 60, 90, 120, 150], unidad: '°C', titulo: 'TEMP.' })}
          <div class="nivel" aria-hidden="true">
            <span class="nivel-linea max" style="bottom:80%">MAX</span>
            <span class="nivel-linea min" style="bottom:35%">MIN</span>
            <i class="nivel-liquido"></i>
          </div>
        </div>
        ${btnSonda(3)}
        <p class="med-estado">Mide la temperatura y el nivel.</p>
        <p class="med-detalle"></p>${marca}
      </article>
      <article class="med-tarjeta entra" style="--i:6" data-id="cableado">
        <header class="med-cab">${icono.cableado}<b>Cableado · red CAN</b><kbd>4</kbd></header>
        ${relojSVG({ min: 0, max: 150, marcas: [0, 30, 60, 90, 120, 150], unidad: 'Ω', titulo: 'CAN-H ↔ CAN-L' })}
        ${btnSonda(4)}
        <p class="med-estado">Mide la resistencia entre CAN-H y CAN-L.</p>
        <p class="med-detalle"></p>${marca}
      </article>
    </div>
    <div class="paso-pie">
      <span class="contador" id="contador">Mediciones: 0 / 4</span>
      <button class="btn" type="button" id="ir-diag" data-principal disabled>Termina las 4 mediciones</button>
    </div>
  </section>`, {
    paso: 2,
    instr: {
      titulo: 'Paso 3 · Mide con la sonda',
      hacer: [
        '<b>Mantén presionada</b> la sonda de cada medición unos <b>1,5 s</b>, hasta que la aguja se quede quieta.',
        '<b>Batería:</b> cambia entre los modos (en reposo, motor encendido…) y mide en cada uno.',
        '<b>Fusibles:</b> mide la continuidad de los 3. <b>Aceite:</b> temperatura y nivel. <b>Cableado:</b> ohmios de la red CAN.',
        T('Teclado: <kbd>1</kbd>–<kbd>4</kbd> elige la medición; mantén <kbd>Enter</kbd> o <kbd>Espacio</kbd> para medir.', 'Con el dedo: déjalo <b>quieto encima</b> de la sonda. Si lo levantas o lo sacas del botón, la lectura sale inestable.'),
      ],
      no: [
        'No sueltes la sonda antes de tiempo: la lectura sale <b>inestable</b> y hay que repetirla.',
        'Nada se marca como bueno o malo: tú decides qué lectura explica el código. ¡Ojo con las pistas falsas!',
      ],
      tiempo: 'Sin límite de tiempo y sin puntos en este paso: mide con calma. La medición empieza con tu primer toque de sonda.',
    },
  });
  aplicarResaltado();

  const hechas = new Set();
  const ir = $('#ir-diag', app), contador = $('#contador', app);
  const tarjeta = (id) => $(`.med-tarjeta[data-id="${id}"]`, app);
  const estado = (id, html) => { $('.med-estado', tarjeta(id)).innerHTML = html; };

  // una tarjeta quedó completa: aparece la lectura del técnico
  function completar(id) {
    if (hechas.has(id)) return;
    hechas.add(id);
    const t = tarjeta(id);
    t.classList.add('medida');
    $('.med-detalle', t).innerHTML = kw(c.lecturas[id]);
    contador.textContent = `Mediciones: ${hechas.size} / 4`;
    if (hechas.size === 4) {
      ir.disabled = false;
      ir.innerHTML = 'Ir al diagnóstico ▸ <kbd>Enter</kbd>';
      sonar.revelar();
    }
  }
  const empezarMedida = (id) => { primerToque(); sonar.bip(); estado(id, 'Midiendo… <b>mantén la sonda</b>'); };
  const inestable = (id, reloj) => { reloj.inestable(); sonar.error(); estado(id, '<b>Lectura inestable:</b> mantén la sonda quieta 1,5 s.'); };

  // --- batería: un valor por modo
  {
    const t = tarjeta('bateria');
    const reloj = controlReloj($('svg.reloj', t), { min: 8, max: 16, dec: 1 });
    const medidos = new Set();
    let modo = 'reposo';
    const nombreModo = (id) => modos.find((x) => x[0] === id)[1].toLowerCase();
    const s = sonda($('.sonda', t), {
      alEmpezar: () => empezarMedida('bateria'),
      alProgreso: (k) => reloj.midiendo(m.bateria[modo], k),
      alInestable: () => inestable('bateria', reloj),
      alListo: () => {
        reloj.fijar(m.bateria[modo]);
        medidos.add(modo);
        $(`[data-modo="${modo}"]`, t).classList.add('medido');
        sonar.bip();
        const faltan = modos.filter((x) => !medidos.has(x[0])).map((x) => x[1].toLowerCase());
        estado('bateria', `${nombreModo(modo)}: <b>${fmt(m.bateria[modo])} V</b>${faltan.length ? ` · falta medir: ${faltan.join(', ')}` : ''}`);
        if (!faltan.length) completar('bateria');
      },
    });
    $$('.med-modo', t).forEach((b) => b.addEventListener('click', () => {
      modo = b.dataset.modo;
      $$('.med-modo', t).forEach((x) => { x.classList.toggle('activo', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      sonar.clic();
      if (medidos.has(modo)) { s.marcar(true); reloj.fijar(m.bateria[modo]); estado('bateria', `${nombreModo(modo)}: <b>${fmt(m.bateria[modo])} V</b>`); }
      else { s.marcar(false); reloj.reposo(); estado('bateria', `Modo: ${nombreModo(modo)}. Mantén la sonda para medir.`); }
    }));
  }

  // --- fusibles: cada fusible es una "sonda"
  {
    const t = tarjeta('fusibles');
    let listos = 0;
    $$('.fus-medir', t).forEach((b) => {
      const f = m.fusibles[+b.dataset.k];
      const lcd = $('.fus-lcd', b);
      let medido = false, reloj = 0;
      sonda(b, {
        alEmpezar: () => { primerToque(); sonar.bip(); lcd.textContent = '…'; estado('fusibles', `Midiendo ${f.n}… <b>mantén la sonda</b>`); },
        alProgreso: (k) => { lcd.textContent = k < 0.9 ? (Math.random() * 9).toFixed(1).replace('.', ',') + ' Ω' : '0,1 Ω'; },
        alInestable: () => { lcd.textContent = 'INEST.'; sonar.error(); estado('fusibles', `<b>${f.n}: lectura inestable.</b> Mantén la sonda quieta 1,5 s.`); },
        alListo: () => {
          medido = true;
          listos++;
          lcd.textContent = TEXTO_FUSIBLE[f.est].lcd;
          sonar.bip();
          estado('fusibles', `<b>${f.n} (${f.uso}, ${f.a} A):</b> ${TEXTO_FUSIBLE[f.est].txt} · ${listos} de ${m.fusibles.length} medidos.`);
          if (listos === m.fusibles.length) completar('fusibles');
        },
      });
      // el fusible intermitente muestra a ratos "OL" (circuito abierto) en su pantallita
      if (f.est === 'intermitente') {
        cadaCuadro((dt) => {
          if (!medido) return;
          reloj += dt;
          lcd.textContent = reloj % 1400 < 950 ? '0,1 Ω' : 'OL';
        });
      }
    });
  }

  // --- aceite: temperatura (reloj) y nivel (barra con MIN y MAX)
  {
    const t = tarjeta('aceite');
    const reloj = controlReloj($('svg.reloj', t), { min: 0, max: 150, dec: 0 });
    const liquido = $('.nivel-liquido', t);
    const textoNivel = (n) => (n < 35 ? 'debajo de la marca MIN' : n > 80 ? 'encima de la marca MAX' : 'entre MIN y MAX');
    sonda($('.sonda', t), {
      alEmpezar: () => { empezarMedida('aceite'); liquido.style.height = '0%'; },
      alProgreso: (k) => { reloj.midiendo(m.aceite.temp, k); liquido.style.height = (m.aceite.nivel * k).toFixed(1) + '%'; },
      alInestable: () => { inestable('aceite', reloj); liquido.style.height = '0%'; },
      alListo: () => {
        reloj.fijar(m.aceite.temp);
        liquido.style.height = m.aceite.nivel + '%';
        sonar.bip();
        estado('aceite', `Temperatura: <b>${m.aceite.temp} °C</b> · Nivel: <b>${textoNivel(m.aceite.nivel)}</b>`);
        completar('aceite');
      },
    });
  }

  // --- cableado: resistencia de la red CAN
  {
    const t = tarjeta('cableado');
    const reloj = controlReloj($('svg.reloj', t), { min: 0, max: 150, dec: 0 });
    sonda($('.sonda', t), {
      alEmpezar: () => empezarMedida('cableado'),
      alProgreso: (k) => reloj.midiendo(m.cableado.ohm, k),
      alInestable: () => inestable('cableado', reloj),
      alListo: () => {
        reloj.fijar(m.cableado.ohm);
        sonar.bip();
        estado('cableado', `Entre CAN-H y CAN-L: <b>${m.cableado.ohm} Ω</b>`);
        completar('cableado');
      },
    });
  }

  ir.addEventListener('click', () => { sonar.clic(); diagnostico(); });
}

// ============================================================
//  5. DIAGNÓSTICO: arrastrar una causa al tablero (o clic / teclas 1–4). 2 intentos.
//     Al fallar se explica por qué esa opción no encaja, sin decir la correcta
//     (la correcta solo se muestra cuando se acaban los intentos).
// ============================================================
function diagnostico() {
  E.pantalla = 'diagnostico';
  const c = E.caso;
  const opciones = barajar(c.causas);
  const correcta = opciones.find((o) => o.correcta);
  let fallos = 0, hecho = false;
  mostrar(`
  <section class="paso">
    <header class="paso-cab">
      <p class="kicker entra">Paso 4 · Diagnóstico</p>
      <h2 class="titulo-paso entra" style="--i:1">¿Cuál es la causa más probable?</h2>
      ${avisoInicio('Toca una causa para empezar')}
      ${lecturasHTML()}
    </header>
    <div class="diag-juego">
      <div class="causas">
        ${opciones.map((o, i) => `<button class="opcion causa entra" style="--i:${i + 3}" type="button" data-num="${i + 1}" data-i="${i}" aria-label="Causa ${i + 1}: ${sinKw(o.texto)}"><kbd>${i + 1}</kbd><span>${kw(o.texto)}</span></button>`).join('')}
      </div>
      <div class="tablero entra" style="--i:4" id="tablero">
        <p class="tablero-titulo">Tablero de diagnóstico</p>
        <div class="tablero-hueco" id="tablero-hueco"><span>${T('Suelta aquí la causa', 'Suelta aquí la causa (o tócala y luego toca aquí)')}</span></div>
        <p class="tablero-intentos" id="intentos">Intentos: 2</p>
      </div>
    </div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, {
    paso: 3,
    instr: {
      titulo: 'Paso 4 · Elige la causa',
      hacer: [
        'Compara cada causa con <b>tus lecturas</b> (la lista de arriba).',
        'Arrastra la causa que explica el código hasta el <b>tablero de diagnóstico</b>.',
        T('Sin arrastrar: haz clic en la causa, o usa las teclas <kbd>1</kbd>–<kbd>4</kbd>.', 'Sin arrastrar: <b>toca la causa</b> y después <b>toca el tablero</b> para confirmar.'),
      ],
      no: ['Cada causa equivocada cuesta <b>1 vida</b>. Tienes <b>2 intentos</b>; los puntos solo se ganan a la primera.'],
      tiempo: TIEMPO_BONUS,
    },
  });
  aplicarResaltado();

  const botones = $$('.causa', app);
  const tablero = $('#tablero', app), hueco = $('#tablero-hueco', app);
  let elegida = null;          // con el dedo: causa tocada que espera el toque en el tablero
  const textoHueco = hueco.innerHTML;
  // elegir (o soltar) una causa con el dedo; el tablero se ilumina para confirmar
  function elegirCausa(i) {
    elegida = elegida === i ? null : i;
    botones.forEach((x, k) => x.classList.toggle('elegida', k === elegida));
    tablero.classList.toggle('esperando', elegida !== null);
    hueco.innerHTML = elegida !== null ? '<span>Toca aquí para confirmar esta causa</span>' : textoHueco;
    if (elegida !== null) sonar.clic();
  }
  const revelar = () => {
    hecho = true;
    if (elegida !== null) elegirCausa(elegida);   // quita la selección
    botones.forEach((x) => { x.disabled = true; });
    botones[opciones.indexOf(correcta)].classList.add('bien');
  };
  // probar la causa i. Devuelve true si era la correcta (la tarjeta se queda en el tablero)
  function probar(i) {
    if (hecho) return false;
    primerToque();
    const o = opciones[i], b = botones[i];
    if (o.correcta) {
      revelar();
      hueco.innerHTML = `<span class="tablero-causa">${kw(o.texto)}</span>`;
      tablero.classList.add('lleno');
      const gan = fallos ? 0 : PUNTOS.diagnostico + bonus();   // puntos solo a la primera
      sumar(gan);
      sonar.acierto();
      avisar('bien', `<b>¡Correcto!</b> ${kw(o.porque)}${gan ? '' : ' <span class="nota">(Sin puntos en este paso por el error anterior.)</span>'}`, 'Ir a la reparación', acciones);
      return true;
    }
    fallos++;
    if (elegida !== null) elegirCausa(elegida);   // quita la selección
    b.disabled = true;
    b.classList.add('mal');
    tablero.classList.remove('rechazo'); void tablero.offsetWidth; tablero.classList.add('rechazo');
    $('#intentos', app).textContent = `Intentos: ${Math.max(0, 2 - fallos)}`;
    perderVida();
    if (E.vidas > 0 && fallos < 2) {
      avisar('mal', `<b>No corresponde.</b> ${kw(o.porque)} ${MENOS_VIDA} Vuelve a mirar tus lecturas: te queda 1 intento.`);
    } else {
      // se acabaron los intentos (o las vidas): ahora sí se muestra la causa correcta
      revelar();
      avisar('mal', `<b>No corresponde.</b> ${kw(o.porque)} ${MENOS_VIDA}<br><b>La causa era:</b> ${kw(correcta.texto)}. ${kw(correcta.porque)}`,
        ...seguirOFin('Ir a la reparación', acciones));
    }
    return false;
  }
  botones.forEach((b, i) => {
    // con el ratón (o las teclas) el clic prueba la causa enseguida; con el dedo primero se elige
    b.addEventListener('click', () => { if (hecho) return; if (esToque()) { primerToque(); elegirCausa(i); } else probar(i); });
    const a = arrastrable(b, {
      destinos: () => [tablero],
      alTocar: primerToque,
      alSoltar: () => { const ok = probar(i); if (ok) a.reiniciar(); return ok; },
    });
  });
  // tocar el tablero confirma la causa elegida con el dedo
  tablero.addEventListener('click', () => { if (elegida !== null && !hecho) probar(elegida); });
}

// ============================================================
//  6A. REPARACIÓN · CAJA DE HERRAMIENTAS: llevar al carro las 2 acciones correctas de 5 (2 intentos)
// ============================================================
function acciones() {
  E.pantalla = 'acciones';
  const c = E.caso;
  const opciones = barajar(c.acciones);
  const sel = [];            // índices de las acciones puestas en el carro (máximo 2)
  let fallos = 0, hecho = false;
  mostrar(`
  <section class="paso">
    <header class="paso-cab">
      <p class="kicker entra">Paso 5 · Reparación (A)</p>
      <h2 class="titulo-paso entra" style="--i:1">Lleva al carro las 2 acciones correctas</h2>
      ${avisoInicio('Toca una herramienta para empezar')}
      ${lecturasHTML(false)}
    </header>
    <div class="taller-juego">
      <div class="caja-herr entra" style="--i:3">
        <p class="caja-herr-tit">${icono.llave} Caja de herramientas</p>
        ${opciones.map((o, i) => `<button class="opcion herramienta" type="button" data-num="${i + 1}" data-i="${i}" aria-pressed="false" aria-label="Acción ${i + 1}: ${sinKw(o.texto)}"><kbd>${i + 1}</kbd><span>${kw(o.texto)}</span></button>`).join('')}
      </div>
      <div class="carro-trabajo entra" style="--i:4" id="carro-trabajo">
        <div class="ct-carro">${carroContorno()}</div>
        <p class="ct-titulo">Orden de trabajo · suelta aquí</p>
        <ol class="ct-huecos" id="huecos"><li class="ct-hueco">Acción 1</li><li class="ct-hueco">Acción 2</li></ol>
        <!-- en celular el botón Confirmar también va aquí abajo, al alcance del pulgar (en computador no se ve) -->
        <button class="btn ct-confirmar" type="button" id="confirmar-cel" data-principal disabled>Confirmar acciones</button>
      </div>
    </div>
    <div class="paso-pie">
      <span class="contador" id="contador">En el carro: 0 / 2</span>
      <button class="btn" type="button" id="confirmar" data-principal disabled>Confirmar acciones</button>
    </div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, {
    paso: 4,
    instr: {
      titulo: 'Paso 5 · Caja de herramientas',
      hacer: [
        'Arrastra desde la caja de herramientas hasta el <b>carro</b> las <b>2 acciones</b> que reparan la falla.',
        T('Sin arrastrar: haz clic en la acción o usa las teclas <kbd>1</kbd>–<kbd>5</kbd>. Para sacarla del carro, tócala otra vez.', 'Sin arrastrar: <b>toca la acción</b> para ponerla en el carro. Para sacarla, tócala otra vez.'),
        T('Cuando tengas 2 en el carro, pulsa <b>Confirmar</b> (<kbd>Enter</kbd>).', 'Cuando tengas 2 en el carro, toca <b>Confirmar</b>.'),
      ],
      no: [
        'No cambies piezas sin comprobar: un buen técnico mide antes de reemplazar.',
        'Cada confirmación con una acción equivocada cuesta <b>1 vida</b> (2 intentos).',
      ],
      tiempo: TIEMPO_BONUS,
    },
  });

  const botones = $$('.herramienta', app), confirmar = $('#confirmar', app), contador = $('#contador', app);
  const carro = $('#carro-trabajo', app), huecos = $$('.ct-hueco', app);
  const confirmarCel = $('#confirmar-cel', app);
  confirmarCel.addEventListener('click', () => confirmar.click());
  const actualizar = () => {
    botones.forEach((b, i) => { b.classList.toggle('en-carro', sel.includes(i)); b.setAttribute('aria-pressed', String(sel.includes(i))); });
    huecos.forEach((h, k) => {
      const i = sel[k];
      h.classList.toggle('lleno', i !== undefined);
      h.innerHTML = i !== undefined ? kw(opciones[i].texto) : `Acción ${k + 1}`;
    });
    contador.textContent = `En el carro: ${sel.length} / 2`;
    confirmar.disabled = sel.length !== 2 || hecho;
    confirmarCel.disabled = confirmar.disabled;
  };
  // poner o quitar una acción del carro
  function alternar(i, soloPoner = false) {
    if (hecho || botones[i].disabled) return;
    primerToque();
    const k = sel.indexOf(i);
    if (k >= 0) { if (soloPoner) return; sel.splice(k, 1); }
    else if (sel.length < 2) sel.push(i);
    else { carro.classList.remove('rechazo'); void carro.offsetWidth; carro.classList.add('rechazo'); return; }   // ya hay 2: hay que quitar una
    sonar.clic();
    actualizar();
  }
  botones.forEach((b, i) => {
    b.addEventListener('click', () => alternar(i));
    arrastrable(b, {
      destinos: () => [carro],
      alTocar: primerToque,
      alSoltar: () => { alternar(i, true); return false; },   // la tarjeta vuelve a la caja (queda marcada "en el carro")
    });
  });
  // tocar un hueco lleno saca esa acción del carro
  huecos.forEach((h, k) => h.addEventListener('click', () => { if (sel[k] !== undefined) alternar(sel[k]); }));

  const revelar = () => {
    hecho = true;
    botones.forEach((x, i) => { x.disabled = true; if (opciones[i].orden) x.classList.add('bien'); });
    confirmar.disabled = true;
    confirmarCel.disabled = true;
  };
  confirmar.addEventListener('click', () => {
    if (sel.length !== 2 || hecho) return;
    const malas = sel.filter((i) => !opciones[i].orden);
    if (malas.length === 0) {
      revelar();
      carro.classList.add('listo');
      const gan = fallos ? 0 : PUNTOS.acciones + bonus();
      sumar(gan);
      sonar.acierto();
      avisar('bien', `<b>¡Correcto! Esas son las 2 acciones.</b> Ahora hay que hacerlas en el orden correcto.${gan ? '' : ' <span class="nota">(Sin puntos en este paso por el error anterior.)</span>'}`, 'Ordenar la reparación', ordenTaller);
      return;
    }
    fallos++;
    perderVida();
    const lista = '<ul class="lista-error">' + malas.map((i) => `<li><b>${kw(opciones[i].texto)}:</b> ${kw(opciones[i].porque)}</li>`).join('') + '</ul>';
    malas.forEach((i) => { sel.splice(sel.indexOf(i), 1); botones[i].disabled = true; botones[i].classList.add('mal'); });
    actualizar();
    if (E.vidas > 0 && fallos < 2) {
      avisar('mal', `<b>${malas.length === 1 ? 'Una de tus elecciones no corresponde' : 'Ninguna de las dos corresponde'}.</b> ${MENOS_VIDA}${lista}Cambia tu elección: te queda 1 intento.`);
    } else {
      revelar();
      const buenas = opciones.filter((o) => o.orden).map((o) => kw(o.texto)).join(' y ');
      avisar('mal', `<b>No corresponde.</b> ${MENOS_VIDA}${lista}<b>Las acciones correctas eran:</b> ${buenas}.`, ...seguirOFin('Ordenar la reparación', ordenTaller));
    }
  });
}

// ============================================================
//  6B. REPARACIÓN · ORDEN: secuencia de taller (medir → reparar → comprobar → borrar y probar)
//      Se arrastran los pasos a la lista (o clic / teclas). Cada paso fuera de orden cuesta puntos.
// ============================================================
function ordenTaller() {
  E.pantalla = 'orden';
  const c = E.caso;
  const correctas = c.acciones.filter((a) => a.orden).sort((a, b) => a.orden - b.orden).map((a) => a.texto);
  const pasos = [c.inicio, ...correctas, c.final];
  const fichas = barajar(pasos.map((t, i) => ({ t, i })));
  mostrar(`
  <section class="paso">
    <header class="paso-cab">
      <p class="kicker entra">Paso 5 · Reparación (B)</p>
      <h2 class="titulo-paso entra" style="--i:1">Ordena la reparación como en el taller</h2>
      ${avisoInicio('Toca un paso para empezar')}
    </header>
    <div class="reto-orden secuencia entra" style="--i:3">
      <ol class="orden-casillas" id="lista-orden">${pasos.map((_, i) => `<li class="casilla"><b>${i + 1}</b><span>…</span></li>`).join('')}</ol>
      <div class="orden-fichas">${fichas.map((f, k) => `<button class="ficha" type="button" data-k="${k}" data-num="${k + 1}"><kbd>${k + 1}</kbd><span>${kw(f.t)}</span></button>`).join('')}</div>
    </div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, {
    paso: 4,
    instr: {
      titulo: 'Paso 5 · Orden de taller',
      hacer: [
        'Arrastra los pasos a la lista numerada, <b>del primero al último</b>.',
        T('Sin arrastrar: haz clic en el paso que sigue, o usa las teclas <kbd>1</kbd>–<kbd>4</kbd>.', 'Sin arrastrar: <b>toca el paso</b> y después <b>toca la lista</b>.'),
        'Regla de taller: <b>primero medir y revisar</b>, después <b>reparar</b>, y al final <b>borrar códigos y probar</b>.',
      ],
      no: [`No pongas un paso antes de tiempo: cada paso fuera de orden cuesta <b>${PUNTOS.errorOrden} puntos</b> (no vidas).`],
      tiempo: TIEMPO_BONUS,
    },
  });

  const casillas = $$('.casilla', app), lista = $('#lista-orden', app);
  let siguiente = 0, errores = 0;
  // explica por qué el paso tocado no va todavía
  const porQueNo = (i) => {
    if (siguiente === 0) return 'Primero hay que <b>medir y revisar</b> para confirmar la falla antes de tocar nada.';
    if (i === pasos.length - 1) return '<b>Borrar los códigos y probar</b> va al final, cuando la reparación ya está hecha.';
    return 'Ese paso va <b>después</b>: piensa qué necesitas hacer primero para que el siguiente tenga sentido.';
  };
  // probar una ficha. Devuelve true si era la que seguía
  function probar(b) {
    if (siguiente >= pasos.length || b.disabled) return false;
    primerToque();
    const f = fichas[+b.dataset.k];
    if (f.i === siguiente) {
      sonar.bip();
      b.disabled = true;
      b.classList.add('usada');
      $('span', casillas[siguiente]).innerHTML = kw(pasos[siguiente]);
      casillas[siguiente].classList.add('llena');
      siguiente++;
      if (siguiente === pasos.length) {
        const gan = errores ? 0 : PUNTOS.orden + bonus();
        sumar(gan);
        sonar.acierto();
        avisar('bien', `<b>¡Secuencia correcta!</b> ${gan ? '' : '<span class="nota">(Sin puntos en este paso por los errores.)</span>'} Ahora, manos a la obra.`, 'Ir al mini reto', () => miniReto(1));
      }
      return true;
    }
    errores++;
    sumar(-PUNTOS.errorOrden);
    sonar.error();
    b.classList.remove('mal'); void b.offsetWidth; b.classList.add('mal');
    avisar('mal', `<b>Fuera de orden.</b> ${porQueNo(f.i)} <span class="menos-vida">−${PUNTOS.errorOrden} puntos</span>`);
    return false;
  }
  // con el dedo: primero se toca el paso (queda elegido) y después la lista
  let elegida = null;
  const fichasBtn = $$('.ficha', app);
  function elegirFicha(b) {
    elegida = elegida === b ? null : b;
    fichasBtn.forEach((x) => x.classList.toggle('elegida', x === elegida));
    lista.classList.toggle('esperando', elegida !== null);
    if (elegida) sonar.clic();
  }
  fichasBtn.forEach((b) => {
    b.addEventListener('click', () => {
      if (b.disabled) return;
      if (esToque()) { primerToque(); elegirFicha(b); } else probar(b);
    });
    const a = arrastrable(b, {
      destinos: () => [lista],
      alTocar: primerToque,
      alSoltar: () => { if (elegida) elegirFicha(elegida); const ok = probar(b); if (ok) a.reiniciar(); return ok; },
    });
  });
  lista.addEventListener('click', () => {
    if (!elegida) return;
    const b = elegida;
    elegirFicha(b);     // quita la selección
    probar(b);
  });
}

// ============================================================
//  7. MINI RETO. El reloj (TIEMPOS_RETO) arranca con el PRIMER TOQUE, no al abrir la pantalla.
//     Si falla, UN reintento con otra variación. Si falla otra vez: −1 vida y "reparado a medias".
// ============================================================
const INSTR_RETO = {
  llenar: {
    hacer: [
      T('<b>Mantén presionado</b> el botón (o la tecla <kbd>Enter</kbd>) para llenar.', '<b>Mantén el dedo</b> sobre el botón para llenar. Si el dedo se sale del botón, se suelta.'),
      '<b>Suelta</b> cuando el nivel esté <b>dentro de la zona marcada</b>. La zona cambia de altura.',
      'El aceite sube cada vez más rápido: suelta a tiempo.',
    ],
    no: [`No te pases de la zona: el aceite se derrama (−${PUNTOS.derrame}) y vuelve a empezar en otra altura.`],
    empezar: T('Mantén el botón para empezar', 'Mantén el dedo en el botón para empezar'),
  },
  orden: {
    hacer: [
      'Toca o arrastra a la lista los <b>4 pasos correctos</b>, en orden.',
      T('Teclado: <kbd>1</kbd>–<kbd>6</kbd>.', 'Con el dedo, un toque en el paso lo pone en la lista (¡ojo: cuenta enseguida!).'),
    ],
    no: [
      `Hay <b>2 pasos TRAMPA</b> que no se deben hacer: cada uno cuesta ${PUNTOS.trampa} puntos.`,
      `Un paso correcto pero antes de tiempo cuesta ${PUNTOS.fueraDeOrden}.`,
    ],
    empezar: 'Toca un paso para empezar',
  },
  arrastrar: {
    hacer: [
      'Lee la <b>ficha</b> de arriba: ahí está la pieza y el lugar correctos.',
      T('Arrastra la pieza hasta su lugar. Sin arrastrar: clic en la pieza y después en el lugar.', 'Arrastra la pieza con el dedo hasta su lugar. Sin arrastrar: toca la pieza y después el lugar.'),
      'Los lugares se mueven un poco: apunta bien.',
    ],
    no: [`Una pieza o un lugar equivocados cuestan ${PUNTOS.piezaMal} puntos.`],
    empezar: 'Toca una pieza para empezar',
  },
};

function miniReto(intento) {
  E.pantalla = 'reto';
  const r = E.caso.reto;
  const SEG = TIEMPOS_RETO[r.tipo] || 25;
  const LIMITE = SEG * 1000;
  const C = 2 * Math.PI * 19;   // largo del círculo del reloj
  const I = INSTR_RETO[r.tipo];
  mostrar(`
  <section class="paso p-reto">
    <header class="paso-cab reto-cab">
      <div>
        <p class="kicker entra">Mini reto · Intento ${intento} de 2</p>
        <h2 class="titulo-paso entra" style="--i:1">${r.titulo}</h2>
        <p class="paso-sub entra" style="--i:2">${r.ayuda}</p>
        ${avisoInicio(I.empezar, false)}
      </div>
      <div class="reto-reloj entra congelado" style="--i:2" id="reloj-reto" aria-label="Tiempo">
        <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="rr-fondo"/><circle cx="22" cy="22" r="19" class="rr-arco" id="arco" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="0"/></svg>
        <b id="seg">${SEG}</b>
      </div>
    </header>
    <div class="reto-zona entra" style="--i:3" id="zona"></div>
    <div class="reto-msg" id="reto-msg" aria-live="polite"></div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, {
    paso: 4,
    pista: false,
    instr: {
      titulo: `Mini reto · ${r.titulo}${intento === 2 ? ' (reintento, con otra variación)' : ''}`,
      hacer: I.hacer,
      no: I.no,
      tiempo: `Tienes ${SEG} s, que empiezan a contar con tu primer toque (no mientras lees). ${intento === 1 ? 'Si se acaba el tiempo, tienes un reintento.' : 'Es el último intento: si falla, pierdes 1 vida.'}`,
    },
  });

  const arco = $('#arco', app), seg = $('#seg', app), msg = $('#reto-msg', app), relojReto = $('#reloj-reto', app);
  let restante = LIMITE, terminado = false, empezado = false;
  // el reloj del reto arranca con el primer toque
  E.alEmpezar = () => { empezado = true; relojReto.classList.remove('congelado'); };

  // errores dentro del reto: cuestan puntos y se explican en una línea
  function penalizar(n, texto) {
    if (terminado) return;
    sumar(-n);
    sonar.error();
    msg.innerHTML = `<span class="entra">${texto} <span class="menos-vida">−${n}</span></span>`;
  }
  function fin(ok) {
    if (terminado) return;
    terminado = true;
    parar();
    if (ok) {
      const gan = intento === 1 ? PUNTOS.reto + Math.round(PUNTOS.bonusMax * (restante / LIMITE)) : PUNTOS.retoSegundo;
      sumar(gan);
      sonar.listo();
      avisar('bien', `<b>¡Reparación lista!</b> ${intento === 1 ? 'Primer intento, con bonus de rapidez.' : 'Lo lograste en el reintento.'} +${gan}`, 'Ver resultado', () => resultado(true));
      return;
    }
    $('#zona', app).classList.add('reto-tiempo');
    if (intento === 1) {
      sonar.error();
      avisar('mal', '<b>Se acabó el tiempo.</b> Tienes un reintento con otra variación.', 'Reintentar', () => miniReto(2));
    } else {
      perderVida();
      E.medio = true;
      avisar('mal', `<b>Falló otra vez.</b> ${MENOS_VIDA} El carro queda <b>reparado a medias</b>: habrá que repetir el trabajo.`, ...seguirOFin('Ver resultado', () => resultado(true)));
    }
  }
  const parar = cadaCuadro((dt) => {
    if (!empezado) return;              // congelado hasta el primer toque
    restante = Math.max(0, restante - dt);
    arco.setAttribute('stroke-dashoffset', (C * (1 - restante / LIMITE)).toFixed(1));
    seg.textContent = Math.ceil(restante / 1000);
    arco.classList.toggle('poco', restante < 5000);
    if (restante <= 0) fin(false);
  });
  iniciarReto($('#zona', app), r, { listo: () => fin(true), penalizar, empezar: primerToque });
  avisoGirar($('#zona', app));
}

// ============================================================
//  8. RESULTADO
// ============================================================
const rangoDe = (p) => [...RANGOS].reverse().find((r) => p >= r.min) || RANGOS[0];

function resultado(gano) {
  E.pantalla = 'resultado';
  const c = E.caso;
  const rango = gano ? rangoDe(E.puntos) : RANGOS[0];
  const idx = RANGOS.indexOf(rango);
  // récord y mejor rango guardados en el navegador
  const record = almacen.leer('record', 0);
  const nuevoRecord = E.puntos > record;
  if (nuevoRecord) almacen.guardar('record', E.puntos);
  if (idx > almacen.leer('mejorRango', -1)) almacen.guardar('mejorRango', idx);
  const causa = c.causas.find((x) => x.correcta);
  const pasos = [c.inicio, ...c.acciones.filter((a) => a.orden).sort((a, b) => a.orden - b.orden).map((a) => a.texto), c.final];
  const falsa = INDICADORES.find((i) => i.id === c.falsa).nombre;
  const clave = INDICADORES.find((i) => i.id === c.clave).nombre;
  if (gano && !E.medio) sonar.listo(); else sonar.perder();
  const titulo = !gano ? 'El carro se quedó en el taller' : E.medio ? 'Carro reparado… a medias' : '¡Carro reparado!';
  const verSolucion = !gano || E.medio;

  mostrar(`
  <section class="resultado ${gano ? 'gano' : 'perdio'} ${E.medio ? 'a-medias' : ''}">
    <div class="res-cab">
      <p class="kicker entra">${!gano ? 'Fin de la partida' : E.medio ? 'Caso resuelto a medias' : 'Caso resuelto'}</p>
      <h1 class="entra" style="--i:1">${titulo}</h1>
      ${E.medio ? '<p class="res-medio entra" style="--i:1">El mini reto falló dos veces: el diagnóstico fue bueno, pero la reparación quedó incompleta.</p>' : ''}
    </div>
    <div class="res-grid">
      <div class="res-tarjeta entra" style="--i:2"><small>Puntaje</small><b class="res-num" id="cuenta">0</b>${nuevoRecord ? '<em class="nuevo">¡Nuevo récord!</em>' : `<em>Récord: ${num(Math.max(record, E.puntos))}</em>`}</div>
      <div class="res-tarjeta entra" style="--i:3"><small>Vidas</small><div class="res-vidas">${corazones()}</div></div>
      <div class="res-tarjeta res-rango r${idx} entra" style="--i:4"><small>Rango</small>
        <span class="estrellas grandes">${'★'.repeat(rango.estrellas)}<i>${'★'.repeat(3 - rango.estrellas)}</i></span>
        <b>${rango.nombre}</b><p>${rango.frase}</p></div>
    </div>
    <article class="res-expl entra" style="--i:5">
      <h3><span class="chip chip-codigo">${c.codigo}</span> ${c.modulo} · ${c.significado}</h3>
      ${verSolucion ? `<ul class="res-sol">
        <li><b>Módulo:</b> ${c.modulo} (${MODULOS[c.modulo].full.toLowerCase()})</li>
        <li><b>Lectura clave:</b> ${clave}. <b>Pista falsa:</b> ${falsa}.</li>
        <li><b>Causa:</b> ${kw(causa.texto)}</li>
        <li><b>Secuencia de taller:</b> ${pasos.map((p, i) => `${i + 1}) ${kw(p)}`).join(' · ')}</li></ul>` : ''}
      <p>${kw(c.explicacion)}</p>
    </article>
    <div class="res-acciones entra" style="--i:6">
      <button class="btn btn-grande" type="button" data-principal id="otra">Jugar otra vez <kbd>Enter</kbd></button>
      <a class="btn btn-sec" href="${URL_PAGINA}">Volver a la página</a>
      <button class="btn btn-sec" type="button" id="al-menu">Menú</button>
    </div>
  </section>`, { hud: false, clase: 'p-resultado' });

  // el puntaje "cuenta" desde 0 hasta el total
  const cuenta = $('#cuenta', app);
  let t = 0;
  const parar = cadaCuadro((dt) => {
    t = Math.min(1, t + dt / 1200);
    const k = 1 - Math.pow(1 - t, 3);
    cuenta.textContent = num(E.puntos * k);
    if (t >= 1) parar();
  });
  // "Jugar otra vez" va directo al escáner (la intro ya se vio)
  $('#otra', app).addEventListener('click', () => { sonar.clic(); nuevaPartida(); escaner(); });
  $('#al-menu', app).addEventListener('click', () => { sonar.clic(); menu(); });
}

// ============================================================
//  Aviso "Gira el celular": solo en celular VERTICAL y solo si el mini juego no cabe en la pantalla.
//  Es discreto, se cierra con ✕ (y ya no vuelve a salir en esta visita) y se puede jugar igual.
//  En horizontal el CSS lo esconde solo.
// ============================================================
let giroCerrado = false;
function avisoGirar(zona) {
  if (giroCerrado || !zona) return;
  if (!window.matchMedia('(max-width: 639.98px) and (orientation: portrait)').matches) return;
  // ¿el mini juego se sale por debajo de la pantalla? (se mide con la página arriba del todo)
  if (zona.getBoundingClientRect().bottom <= window.innerHeight) return;
  const d = document.createElement('div');
  d.className = 'aviso-girar';
  d.setAttribute('role', 'status');
  d.innerHTML = '<span class="ag-icono" aria-hidden="true">⟳</span><span>Gira el celular para jugar más cómodo</span><button type="button" aria-label="Cerrar aviso">✕</button>';
  app.appendChild(d);   // vive dentro de #app: al cambiar de pantalla se borra solo
  $('button', d).addEventListener('click', () => { giroCerrado = true; d.remove(); });
}
