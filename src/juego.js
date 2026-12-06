// ============================================================
//  juego.js → el flujo del juego, pantalla por pantalla
//
//   menú → intro → escáner → módulo → revisión → diagnóstico → reparación → mini reto → resultado
//
//  "E" guarda el estado de la partida (caso, vidas, puntos…).
//  mostrar() cambia la pantalla: borra la anterior, sus temporizadores y sus eventos.
// ============================================================
import { CASOS, INDICADORES, MODULOS } from './casos.js';
import { PUNTOS, VIDAS, RANGOS, PASOS, URL_PAGINA } from './config.js';
import { $, $$, kw, sinKw, barajar, almacen, num } from './util.js';
import { esperar, cadaCuadro, limpiar, pausar, estaPausado, ahora } from './motor.js';
import { sonar, sonidoActivo, alternarSonido } from './audio.js';
import { introHTML, DURACION_INTRO } from './intro.js';
import { iniciarReto } from './retos.js';
import { icono, carroContorno } from './graficos.js';

const app = $('#app');

// capa para ventanas encima del juego (pausa y pistas)
const capa = document.createElement('div');
capa.id = 'capa';
capa.hidden = true;
document.body.appendChild(capa);

// ---------- estado de la partida ----------
const E = {
  caso: null,          // el caso que se está jugando
  vidas: VIDAS,
  puntos: 0,
  pistasVistas: 0,     // cuántas pistas se han abierto
  inicioPaso: 0,       // cuándo empezó el paso actual (para el bonus de tiempo)
  errorPaso: false,    // ¿ya se equivocó en este paso? (entonces no gana puntos en él)
  pantalla: '',        // nombre de la pantalla actual
  codigoVisible: false,
  conPista: false,     // ¿se puede pedir pista en esta pantalla?
};

// ============================================================
//  Utilidades de pantalla
// ============================================================

// cambia la pantalla. Opciones: paso (para la barra de arriba), hud (mostrar barra), clase, pista
function mostrar(html, { paso = -1, hud = true, clase = '', pista = true } = {}) {
  limpiar();                 // borra temporizadores y eventos de la pantalla anterior
  cerrarCapa(false);
  E.conPista = hud && pista;
  app.innerHTML = (hud ? hudHTML(paso) : '') + `<main class="pantalla ${clase}">${html}</main>`;
  if (hud) conectarHud();
  E.inicioPaso = ahora();
  E.errorPaso = false;
  window.scrollTo(0, 0);
}

const corazones = () => Array.from({ length: VIDAS }, (_, i) =>
  `<span class="corazon ${i < E.vidas ? '' : 'perdido'}">${icono.corazon}</span>`).join('');

function hudHTML(paso) {
  return `
  <header class="hud">
    <div class="hud-marca"><span class="marca-tri"></span><b>TU TALLER</b><em>Diagnóstico</em></div>
    <ol class="hud-pasos" aria-label="Pasos">
      ${PASOS.map((n, i) => `<li class="${i < paso ? 'hecho' : ''}${i === paso ? ' actual' : ''}"><b>${i < paso ? '✓' : i + 1}</b><span>${n}</span></li>`).join('')}
    </ol>
    <div class="hud-der">
      ${E.codigoVisible ? `<span class="hud-codigo" title="Código de falla">${E.caso.codigo}</span>` : ''}
      <div class="hud-vidas" id="vidas" aria-label="Vidas: ${E.vidas}">${corazones()}</div>
      <div class="hud-puntos"><small>Puntos</small><b id="puntos">${num(E.puntos)}</b></div>
      <button class="btn-mini" id="btn-pista" type="button" ${E.conPista ? '' : 'disabled'} title="Ver una pista (cuesta ${PUNTOS.pista} puntos)">
        ${icono.pista}<span>Pista</span><small>−${PUNTOS.pista}</small></button>
      <button class="btn-mini solo-icono" id="btn-sonido" type="button" aria-pressed="${sonidoActivo()}" title="Sonido">${sonidoActivo() ? icono.sonidoSi : icono.sonidoNo}</button>
    </div>
  </header>`;
}

function conectarHud() {
  $('#btn-pista', app).addEventListener('click', abrirPista);
  $('#btn-sonido', app).addEventListener('click', (e) => cambiarSonido(e.currentTarget));
}

function cambiarSonido(boton) {
  const si = alternarSonido();
  boton.setAttribute('aria-pressed', si);
  boton.innerHTML = (si ? icono.sonidoSi : icono.sonidoNo) + (boton.dataset.texto ? `<span>Sonido: ${si ? 'sí' : 'no'}</span>` : '');
}

// suma puntos, actualiza la barra y muestra el número "flotando"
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

// bonus por responder rápido: 30 puntos al instante, baja hasta 0 a los 15 segundos
function bonus() {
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
function avisar(tipo, html, textoBoton, accion) {
  const a = $('#aviso', app);
  a.className = 'aviso ' + tipo;
  a.innerHTML = `<div class="aviso-caja entra"><p>${html}</p>${textoBoton ? `<button class="btn" type="button" data-principal id="seguir">${textoBoton} <kbd>Enter</kbd></button>` : ''}</div>`;
  if (textoBoton) $('#seguir', a).addEventListener('click', () => { sonar.clic(); accion(); });
}

// resumen de la revisión (los 4 indicadores) en chips pequeños
const estadoMini = () => INDICADORES.map((ind) => {
  const st = E.caso.estado[ind.id];
  return `<span class="chip ${st.valor === 'ok' ? 'chip-ok' : 'chip-falla'}">${icono[ind.id]}${ind.nombre}: ${st.valor === 'ok' ? 'OK' : 'FALLA'}</span>`;
}).join('');

// ============================================================
//  Capas: pausa y pistas
// ============================================================
function abrirCapa(html) {
  capa.innerHTML = `<div class="capa-fondo"></div><div class="capa-caja entra" role="dialog" aria-modal="true">${html}</div>`;
  capa.hidden = false;
  pausar(true);              // mientras la capa está abierta, el tiempo del juego se detiene
  const b = $('[data-capa-principal]', capa);
  if (b) b.focus({ preventScroll: true });
}
function cerrarCapa(seguir = true) {
  if (capa.hidden) return;
  capa.hidden = true;
  capa.innerHTML = '';
  if (seguir) pausar(false);
}

function abrirPausa() {
  abrirCapa(`
    <p class="kicker">Juego en pausa</p>
    <h2>Pausa</h2>
    <p>El tiempo está detenido.</p>
    <div class="capa-botones">
      <button class="btn" type="button" data-capa-principal id="c-seguir">Continuar <kbd>Esc</kbd></button>
      <button class="btn btn-sec" type="button" id="c-menu">Salir al menú</button>
    </div>`);
  $('#c-seguir', capa).addEventListener('click', () => cerrarCapa());
  $('#c-menu', capa).addEventListener('click', () => { pausar(false); menu(); });
}

function abrirPista() {
  if (!E.conPista || !E.caso) return;
  const pistas = E.caso.pistas;
  // abrir una pista nueva cuesta puntos; volver a ver las anteriores es gratis
  if (E.pistasVistas < pistas.length) {
    E.pistasVistas++;
    sumar(-PUNTOS.pista);
    sonar.revelar();
  }
  const quedan = pistas.length - E.pistasVistas;
  abrirCapa(`
    <p class="kicker">${icono.pista} Pista ${E.pistasVistas} de ${pistas.length}</p>
    <h2>Pistas del caso</h2>
    <ol class="lista-pistas">${pistas.slice(0, E.pistasVistas).map((p, i) => `<li class="${i === E.pistasVistas - 1 ? 'nueva' : ''}">${kw(p)}</li>`).join('')}</ol>
    <p class="nota">${quedan ? `Quedan ${quedan}. Cada pista nueva cuesta ${PUNTOS.pista} puntos.` : 'Ya viste todas las pistas.'}</p>
    <div class="capa-botones"><button class="btn" type="button" data-capa-principal id="c-cerrar">Entendido <kbd>Enter</kbd></button></div>`);
  $('#c-cerrar', capa).addEventListener('click', () => cerrarCapa());
}

// ============================================================
//  Teclado: Enter = botón principal, 1–4 = opciones, Esc = saltar / pausa / cerrar
// ============================================================
window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.repeat && e.key !== 'Enter') return;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!capa.hidden) { cerrarCapa(); return; }
    if (E.pantalla === 'intro') { escaner(); return; }
    if (['menu', 'resultado', 'bloqueo'].includes(E.pantalla)) return;
    abrirPausa();
    return;
  }
  if (!capa.hidden) return;                       // con la capa abierta, el teclado lo manejan sus botones
  if (estaPausado()) return;
  const enfocado = document.activeElement;
  const enBoton = enfocado && enfocado !== document.body && enfocado.matches('button, a, [role="button"], input');
  if (e.key === 'Enter' && !enBoton && !e.repeat) {
    const p = $$('[data-principal]', app).find((b) => !b.disabled && b.offsetParent !== null);
    if (p) { e.preventDefault(); p.click(); }
  }
  if (/^[1-4]$/.test(e.key)) {
    const b = $(`[data-num="${e.key}"]:not([disabled])`, app);
    if (b) { e.preventDefault(); b.click(); }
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
      <p class="menu-sub entra" style="--i:2">Un RS 6 Avant GT llega en grúa con la luz del motor encendida. Lee el código, sigue las pistas y decide: ¿es el <b class="kw">TCM</b> o el <b class="kw">ECM</b>?</p>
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
        <li><b>Módulo:</b> decide si es del TCM (caja) o del ECM (motor).</li>
        <li><b>Revisión:</b> mira batería, fusibles, aceite y cableado. ¡Ahí está la pista!</li>
        <li><b>Diagnóstico:</b> elige la causa más probable.</li>
        <li><b>Reparación:</b> elige qué hacer y supera el mini reto.</li>
        <li>Tienes <b>3 vidas</b>. Responder rápido da bonus. La <b>pista</b> cuesta ${PUNTOS.pista} puntos.</li>
        <li>Teclas: <kbd>Enter</kbd> avanzar · <kbd>1</kbd>–<kbd>4</kbd> elegir · <kbd>Esc</kbd> pausa.</li>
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
  E.codigoVisible = false;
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
  const volt = c.estado.bateria.valor === 'ok' ? '12,6 V' : '11,4 V ⚠';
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
  // escribe una línea del registro cada 380 ms
  function escribir() {
    const t = lineas[i];
    const li = document.createElement('li');
    li.textContent = '> ' + t;
    if (t.includes('✕') || t.includes('⚠')) li.className = 'mal';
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

// ============================================================
//  3. ELEGIR MÓDULO
// ============================================================
function elegirModulo() {
  E.pantalla = 'modulo';
  const c = E.caso;
  mostrar(`
  <section class="paso">
    <header class="paso-cab">
      <p class="kicker entra">Paso 2 · Módulo</p>
      <h2 class="titulo-paso entra" style="--i:1">¿Qué módulo guarda esta falla?</h2>
      <p class="paso-sub entra" style="--i:2"><span class="chip chip-codigo">${c.codigo}</span>${c.significado}</p>
    </header>
    <div class="modulos">
      ${['TCM', 'ECM'].map((m, i) => `
        <button class="tarjeta-modulo entra" style="--i:${i + 3}" type="button" data-num="${i + 1}" data-m="${m}">
          <kbd>${i + 1}</kbd>
          <span class="tm-icono">${m === 'TCM' ? icono.engranaje : icono.chip}</span>
          <b>${m}</b><em>${MODULOS[m].full}</em>
          <p>${kw(MODULOS[m].texto)}</p>
        </button>`).join('')}
    </div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, { paso: 1 });

  $$('.tarjeta-modulo', app).forEach((b) => b.addEventListener('click', () => {
    const botones = $$('.tarjeta-modulo', app);
    botones.forEach((x) => { x.disabled = true; });
    const bien = b.dataset.m === c.modulo;
    botones.find((x) => x.dataset.m === c.modulo).classList.add('bien');
    if (bien) {
      const gan = PUNTOS.modulo + bonus();
      sumar(gan);
      sonar.acierto();
      avisar('bien', `<b>¡Correcto! Es el ${c.modulo}.</b> ${c.porQueModulo}`, 'Revisar el carro', revision);
    } else {
      b.classList.add('mal');
      perderVida();
      avisar('mal', `<b>No: es el ${c.modulo}.</b> ${c.porQueModulo} <span class="menos-vida">−1 vida</span>`,
        E.vidas > 0 ? 'Seguir con el ' + c.modulo : 'Ver resultado', E.vidas > 0 ? revision : () => resultado(false));
    }
  }));
}

// ============================================================
//  4. REVISIÓN: batería, fusibles, aceite y cableado
// ============================================================
function revision() {
  E.pantalla = 'revision';
  const c = E.caso;
  mostrar(`
  <section class="paso">
    <header class="paso-cab">
      <p class="kicker entra">Paso 3 · Revisión</p>
      <h2 class="titulo-paso entra" style="--i:1">Revisa el estado del carro</h2>
      <p class="paso-sub entra" style="--i:2"><span class="chip chip-codigo">${c.codigo}</span><span class="chip">${c.modulo}</span>Haz clic en cada indicador. Lo que falle es tu pista principal.</p>
    </header>
    <div class="indicadores">
      ${INDICADORES.map((ind, i) => `
        <button class="indicador entra" style="--i:${i + 3}" type="button" data-num="${i + 1}" data-id="${ind.id}">
          <kbd>${i + 1}</kbd>
          <span class="ind-icono">${icono[ind.id]}</span>
          <b class="ind-nombre">${ind.nombre}</b>
          <svg class="medidor" viewBox="0 0 120 70" aria-hidden="true">
            <path d="M10,62 A50,50 0 0 1 34,19" class="m-rojo"/>
            <path d="M36,18 A50,50 0 0 1 72,13" class="m-ambar"/>
            <path d="M74,14 A50,50 0 0 1 110,62" class="m-verde"/>
            <line x1="60" y1="62" x2="60" y2="20" class="m-aguja"/>
            <circle cx="60" cy="62" r="5" class="m-centro"/>
          </svg>
          <span class="ind-estado">Revisar</span>
          <span class="ind-detalle"></span>
        </button>`).join('')}
    </div>
    <div class="paso-pie">
      <button class="btn" type="button" id="ir-diag" data-principal disabled>Revisa los 4 indicadores (0/4)</button>
    </div>
  </section>`, { paso: 2 });

  let revisados = 0;
  const ir = $('#ir-diag', app);
  $$('.indicador', app).forEach((b) => b.addEventListener('click', () => {
    if (b.classList.contains('revisando') || b.classList.contains('revisado')) return;
    const st = c.estado[b.dataset.id];
    b.classList.add('revisando');
    // la aguja barre todo el medidor y se queda en verde (OK) o en rojo (FALLA)
    b.style.setProperty('--ang', st.valor === 'ok' ? '52deg' : '-62deg');
    sonar.revelar();
    esperar(900, () => {
      b.classList.remove('revisando');
      b.classList.add('revisado', st.valor === 'ok' ? 'es-ok' : 'es-falla');
      $('.ind-estado', b).textContent = st.valor === 'ok' ? 'OK' : 'FALLA';
      $('.ind-detalle', b).innerHTML = kw(st.detalle);
      if (st.valor === 'ok') sonar.bip(); else sonar.error();
      revisados++;
      ir.textContent = revisados < 4 ? `Revisa los 4 indicadores (${revisados}/4)` : 'Ir al diagnóstico ▸';
      if (revisados === 4) { ir.disabled = false; ir.innerHTML += ' <kbd>Enter</kbd>'; }
    });
  }));
  ir.addEventListener('click', () => { sonar.clic(); diagnostico(); });
}

// ============================================================
//  5 y 6. PREGUNTAS: diagnóstico (causa) y reparación (acción)
// ============================================================
function pregunta({ paso, kicker, titulo, sub, lista, puntos, siguiente }) {
  const c = E.caso;
  const opciones = barajar(lista);
  mostrar(`
  <section class="paso">
    <header class="paso-cab">
      <p class="kicker entra">${kicker}</p>
      <h2 class="titulo-paso entra" style="--i:1">${titulo}</h2>
      <p class="paso-sub entra" style="--i:2"><span class="chip chip-codigo">${c.codigo}</span><span class="chip">${c.modulo}</span>${sub}</p>
      <div class="chips-estado entra" style="--i:2">${estadoMini()}</div>
    </header>
    <div class="opciones">
      ${opciones.map((o, i) => `<button class="opcion entra" style="--i:${i + 3}" type="button" data-num="${i + 1}" data-i="${i}" aria-label="Opción ${i + 1}: ${sinKw(o.texto)}"><kbd>${i + 1}</kbd><span>${kw(o.texto)}</span></button>`).join('')}
    </div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, { paso });

  $$('.opcion', app).forEach((b) => b.addEventListener('click', () => {
    const o = opciones[+b.dataset.i];
    if (o.correcta) {
      $$('.opcion', app).forEach((x) => { x.disabled = true; });
      b.classList.add('bien');
      const gan = E.errorPaso ? 0 : puntos + bonus();   // si ya se equivocó en este paso, no gana puntos
      sumar(gan);
      sonar.acierto();
      avisar('bien', `<b>¡Correcto!</b> ${kw(o.porque)}${gan ? '' : ' <span class="nota">(Sin puntos en este paso por el error anterior.)</span>'}`, 'Continuar', siguiente);
    } else {
      b.disabled = true;
      b.classList.add('mal');
      E.errorPaso = true;
      perderVida();
      if (E.vidas > 0) avisar('mal', `<b>No es esa.</b> ${kw(o.porque)} <span class="menos-vida">−1 vida</span> Intenta otra vez.`);
      else {
        $$('.opcion', app).forEach((x) => { x.disabled = true; });
        avisar('mal', `<b>No es esa.</b> ${kw(o.porque)} <span class="menos-vida">−1 vida</span>`, 'Ver resultado', () => resultado(false));
      }
    }
  }));
}

function diagnostico() {
  E.pantalla = 'diagnostico';
  pregunta({
    paso: 3, kicker: 'Paso 4 · Diagnóstico', titulo: '¿Cuál es la causa más probable?',
    sub: 'Usa lo que encontraste en la revisión.', lista: E.caso.causas, puntos: PUNTOS.diagnostico, siguiente: reparacion,
  });
}

function reparacion() {
  E.pantalla = 'reparacion';
  pregunta({
    paso: 4, kicker: 'Paso 5 · Reparación', titulo: '¿Qué reparación haces?',
    sub: 'Un buen técnico empieza por lo más simple y comprueba antes de cambiar piezas.', lista: E.caso.reparaciones, puntos: PUNTOS.reparacion, siguiente: miniReto,
  });
}

// ============================================================
//  7. MINI RETO (12 segundos, sin perder vidas)
// ============================================================
function miniReto() {
  E.pantalla = 'reto';
  const r = E.caso.reto;
  const LIMITE = 12000;
  const C = 2 * Math.PI * 19;   // largo del círculo del reloj
  mostrar(`
  <section class="paso p-reto">
    <header class="paso-cab reto-cab">
      <div>
        <p class="kicker entra">Mini reto · Manos a la obra</p>
        <h2 class="titulo-paso entra" style="--i:1">${r.titulo}</h2>
        <p class="paso-sub entra" style="--i:2">${r.ayuda}</p>
      </div>
      <div class="reto-reloj entra" style="--i:2" aria-label="Tiempo">
        <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="rr-fondo"/><circle cx="22" cy="22" r="19" class="rr-arco" id="arco" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="0"/></svg>
        <b id="seg">12</b>
      </div>
    </header>
    <div class="reto-zona entra" style="--i:3" id="zona"></div>
    <div class="aviso" id="aviso" aria-live="polite"></div>
  </section>`, { paso: 4, pista: false });

  const arco = $('#arco', app), seg = $('#seg', app);
  let restante = LIMITE, terminado = false;
  function fin(ok) {
    if (terminado) return;
    terminado = true;
    parar();
    const gan = ok ? Math.round(PUNTOS.bonusMax * (restante / LIMITE)) : 0;
    if (ok) {
      sonar.listo();
      sumar(gan);   // la reparación ya sumó sus 150 puntos al elegirla; aquí solo va el bonus de rapidez
      avisar('bien', `<b>¡Reparación lista!</b> Bonus de rapidez: +${gan}.`, 'Ver resultado', () => resultado(true));
    } else {
      $('#zona', app).classList.add('reto-tiempo');
      sonar.error();
      avisar('mal', '<b>Se acabó el tiempo.</b> El jefe de taller te ayudó a terminar: sin bonus, pero el carro quedó reparado.', 'Ver resultado', () => resultado(true));
    }
  }
  const parar = cadaCuadro((dt) => {
    restante = Math.max(0, restante - dt);
    arco.setAttribute('stroke-dashoffset', (C * (1 - restante / LIMITE)).toFixed(1));
    seg.textContent = Math.ceil(restante / 1000);
    arco.classList.toggle('poco', restante < 4000);
    if (restante <= 0) fin(false);
  });
  iniciarReto($('#zona', app), r, () => fin(true));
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
  const causa = c.causas.find((x) => x.correcta), arreglo = c.reparaciones.find((x) => x.correcta);
  if (gano) sonar.listo(); else sonar.perder();

  mostrar(`
  <section class="resultado ${gano ? 'gano' : 'perdio'}">
    <div class="res-cab">
      <p class="kicker entra">${gano ? 'Caso resuelto' : 'Fin de la partida'}</p>
      <h1 class="entra" style="--i:1">${gano ? '¡Carro reparado!' : 'El carro se quedó en el taller'}</h1>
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
      ${gano ? '' : `<ul class="res-sol">
        <li><b>Módulo:</b> ${c.modulo} (${MODULOS[c.modulo].full.toLowerCase()})</li>
        <li><b>Causa:</b> ${kw(causa.texto)}</li>
        <li><b>Reparación:</b> ${kw(arreglo.texto)}</li></ul>`}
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

// pantalla de "solo computador" (la usa main.js)
export function marcarBloqueo(si) {
  if (si) { E.pantalla = 'bloqueo'; limpiar(); cerrarCapa(); }
}
