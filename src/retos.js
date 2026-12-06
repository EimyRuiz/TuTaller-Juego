// ============================================================
//  retos.js → mini retos de reparación (5 a 10 segundos, fáciles y vistosos)
//
//    llenar    → mantener presionado un botón hasta llenar el nivel de aceite
//    orden     → hacer clic en los pasos en el orden correcto
//    arrastrar → llevar el conector o el fusible a su lugar (arrastrando o con dos clics)
//
//  iniciarReto(zona, reto, listo) dibuja el reto dentro de "zona" y llama listo() al terminarlo.
//  El reloj del reto lo maneja juego.js.
// ============================================================
import { LITE } from './config.js';
import { $, $$, kw, barajar } from './util.js';
import { cadaCuadro, esperar, alLimpiar } from './motor.js';
import { sonar } from './audio.js';
import { icono } from './graficos.js';

export function iniciarReto(zona, reto, listo) {
  if (reto.tipo === 'llenar') return retoLlenar(zona, reto, listo);
  if (reto.tipo === 'orden') return retoOrden(zona, reto, listo);
  return retoArrastrar(zona, reto, listo);
}

// chispas de celebración alrededor de un punto (en modo ligero, menos chispas)
function chispas(contenedor, x, y) {
  const n = LITE ? 6 : 16;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'chispa';
    const a = (i / n) * Math.PI * 2;
    const d = 40 + Math.random() * 50;
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
    s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
    contenedor.appendChild(s);
  }
}

// ---------------------------------------------------------- LLENAR
function retoLlenar(zona, reto, listo) {
  zona.innerHTML = `
    <div class="reto-llenar">
      <div class="tanque" aria-hidden="true">
        <div class="tanque-liquido" id="liquido">${LITE ? '' : '<span class="burbuja"></span><span class="burbuja"></span><span class="burbuja"></span><span class="burbuja"></span>'}</div>
        <span class="tanque-marca max">MAX</span><span class="tanque-marca min">MIN</span>
      </div>
      <div class="llenar-lado">
        <p class="llenar-etiqueta">${reto.etiqueta}</p>
        <p class="llenar-pct" id="pct">0%</p>
        <button class="btn btn-grande btn-mantener" id="mantener" type="button">${icono.aceite} MANTÉN PRESIONADO</button>
        <p class="llenar-nota">También puedes mantener la tecla <kbd>Enter</kbd>.</p>
      </div>
    </div>`;
  const liquido = $('#liquido', zona), pct = $('#pct', zona), boton = $('#mantener', zona);
  let nivel = 0, presionado = false, terminado = false;

  const bajar = () => { presionado = false; boton.classList.remove('activo'); liquido.classList.remove('llenando'); };
  const subir = () => { if (terminado) return; presionado = true; boton.classList.add('activo'); liquido.classList.add('llenando'); };
  boton.addEventListener('pointerdown', (e) => { e.preventDefault(); subir(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => boton.addEventListener(ev, bajar));
  // teclado: Enter sostenido. Se usa "captura" para que el Enter no active otro botón del juego.
  // (al terminar el reto ya no se captura: Enter queda libre para el botón "Ver resultado")
  const abajo = (e) => { if (e.key === 'Enter' && !terminado) { e.preventDefault(); subir(); } };
  const arriba = (e) => { if (e.key === 'Enter' && !terminado) { e.preventDefault(); bajar(); } };
  window.addEventListener('keydown', abajo, true);
  window.addEventListener('keyup', arriba, true);
  alLimpiar(() => { window.removeEventListener('keydown', abajo, true); window.removeEventListener('keyup', arriba, true); });

  cadaCuadro((dt) => {
    if (terminado) return;
    const s = dt / 1000;
    nivel += presionado ? 34 * s : -9 * s;        // sube rápido si mantienes, baja despacio si sueltas
    nivel = Math.max(0, Math.min(100, nivel));
    liquido.style.height = nivel.toFixed(1) + '%';
    pct.textContent = Math.round(nivel) + '%';
    if (nivel >= 100) {
      terminado = true;
      bajar();
      boton.disabled = true;
      boton.textContent = '¡NIVEL CORRECTO!';
      zona.classList.add('reto-ok');
      const r = $('.tanque', zona).getBoundingClientRect(), z = zona.getBoundingClientRect();
      chispas(zona, r.left - z.left + r.width / 2, r.top - z.top + 20);
      listo();
    }
  });
}

// ---------------------------------------------------------- ORDEN
function retoOrden(zona, reto, listo) {
  const orden = barajar(reto.pasos.map((_, i) => i));
  zona.innerHTML = `
    <div class="reto-orden">
      <ol class="orden-casillas">${reto.pasos.map((_, i) => `<li class="casilla"><b>${i + 1}</b><span>…</span></li>`).join('')}</ol>
      <div class="orden-fichas">${orden.map((i, k) => `<button class="ficha entra" style="--i:${k}" type="button" data-paso="${i}" data-num="${k + 1}"><kbd>${k + 1}</kbd>${kw(reto.pasos[i])}</button>`).join('')}</div>
    </div>`;
  const casillas = $$('.casilla', zona);
  let siguiente = 0;
  $$('.ficha', zona).forEach((f) => f.addEventListener('click', () => {
    if (+f.dataset.paso === siguiente) {
      // paso correcto: la ficha "viaja" a su casilla
      sonar.bip();
      f.disabled = true;
      f.classList.add('usada');
      const cas = casillas[siguiente];
      $('span', cas).innerHTML = kw(reto.pasos[siguiente]);
      cas.classList.add('llena');
      siguiente++;
      if (siguiente === reto.pasos.length) {
        zona.classList.add('reto-ok');
        const r = cas.getBoundingClientRect(), z = zona.getBoundingClientRect();
        chispas(zona, r.left - z.left + r.width / 2, r.top - z.top + r.height / 2);
        listo();
      }
    } else {
      // paso equivocado: la ficha tiembla (no quita vidas, es solo un reto)
      sonar.error();
      f.classList.remove('mal'); void f.offsetWidth; f.classList.add('mal');
    }
  }));
}

// ---------------------------------------------------------- ARRASTRAR
function retoArrastrar(zona, reto, listo) {
  const esFusible = reto.pieza === 'fusible';
  const pieza = esFusible
    ? `<div class="fus-pieza"><span>15A</span></div>`
    : `<div class="con-pieza"><i></i><i></i><i></i></div>`;
  const destino = esFusible
    ? `<div class="caja-fus"><p>CAJA DE FUSIBLES</p><div class="fus-filas">
         <div class="fus-slot lleno"><span>10A</span><em>BCM</em></div>
         <div class="fus-slot objetivo" id="objetivo" role="button" tabindex="0" aria-label="Espacio vacío del fusible ${reto.destino}"><span>?</span><em>${reto.destino}</em></div>
         <div class="fus-slot lleno"><span>20A</span><em>TCM</em></div></div></div>`
    : `<div class="modulo-caja"><b>${reto.destino}</b><small>módulo</small>
         <div class="socket objetivo" id="objetivo" role="button" tabindex="0" aria-label="Conector del ${reto.destino}"><i></i><i></i><i></i></div></div>`;
  zona.innerHTML = `
    <div class="reto-arrastrar ${esFusible ? 'es-fusible' : 'es-conector'}" id="area">
      <svg class="cable" id="cable" aria-hidden="true"><path id="cable-p"/></svg>
      ${esFusible ? '' : '<div class="cable-origen"></div>'}
      <button class="pieza" id="pieza" type="button" aria-label="${esFusible ? 'Fusible nuevo' : 'Conector'}">${pieza}</button>
      <div class="destino">${destino}</div>
      <p class="arrastrar-nota">${esFusible ? 'Fusible nuevo de 15A' : 'Cable de la red CAN'}</p>
    </div>`;
  const area = $('#area', zona), btn = $('#pieza', zona), obj = $('#objetivo', zona);
  const svg = $('#cable', zona), camino = $('#cable-p', zona);
  let dx = 0, dy = 0, arrastrando = false, inicio = null, movio = false, terminado = false, elegido = false;

  // dibuja el cable desde el borde izquierdo hasta la pieza (solo para el conector)
  function cable() {
    if (esFusible) return;
    const a = area.getBoundingClientRect(), p = btn.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${a.width.toFixed(0)} ${a.height.toFixed(0)}`);
    const x0 = 0, y0 = a.height * 0.5;
    const x1 = p.left - a.left + 6, y1 = p.top - a.top + p.height / 2;
    const medio = (x0 + x1) / 2;
    camino.setAttribute('d', `M${x0},${y0} C${medio},${y0 + 60} ${medio},${y1 + 60} ${x1},${y1}`);
  }
  function mover() { btn.style.transform = `translate(${dx}px, ${dy}px)`; cable(); }

  // ¿qué tan lejos está la pieza del objetivo? (en pixeles)
  function distancia() {
    const p = btn.getBoundingClientRect(), o = obj.getBoundingClientRect();
    return Math.hypot(p.left + p.width / 2 - (o.left + o.width / 2), p.top + p.height / 2 - (o.top + o.height / 2));
  }
  // coloca la pieza exactamente sobre el objetivo y termina el reto
  function encajar() {
    if (terminado) return;
    terminado = true;
    const p = btn.getBoundingClientRect(), o = obj.getBoundingClientRect();
    dx += o.left + o.width / 2 - (p.left + p.width / 2);
    dy += o.top + o.height / 2 - (p.top + p.height / 2);
    btn.classList.add('encajando');
    mover();
    // durante la transición el cable sigue a la pieza
    const quitar = cadaCuadro(() => cable());
    esperar(420, () => {
      quitar();
      cable();
      area.classList.add('conectado');
      zona.classList.add('reto-ok');
      btn.disabled = true;
      const o2 = obj.getBoundingClientRect(), z = zona.getBoundingClientRect();
      chispas(zona, o2.left - z.left + o2.width / 2, o2.top - z.top + o2.height / 2);
      listo();
    });
  }

  btn.addEventListener('pointerdown', (e) => {
    if (terminado) return;
    arrastrando = true; movio = false;
    inicio = { x: e.clientX - dx, y: e.clientY - dy, cx: e.clientX, cy: e.clientY };
    btn.setPointerCapture(e.pointerId);
    btn.classList.add('arrastrando');
    btn.classList.remove('volviendo');
  });
  btn.addEventListener('pointermove', (e) => {
    if (!arrastrando) return;
    if (Math.hypot(e.clientX - inicio.cx, e.clientY - inicio.cy) > 5) movio = true;
    dx = e.clientX - inicio.x; dy = e.clientY - inicio.y;
    mover();
    obj.classList.toggle('cerca', distancia() < 70);
  });
  const soltar = () => {
    if (!arrastrando) return;
    arrastrando = false;
    btn.classList.remove('arrastrando');
    if (!movio) return;                                  // fue un clic, no un arrastre (lo maneja "click")
    if (distancia() < 70) { sonar.acierto(); encajar(); return; }
    // muy lejos: la pieza vuelve a su lugar
    btn.classList.add('volviendo');
    dx = 0; dy = 0; mover();
    const quitar = cadaCuadro(() => cable());
    esperar(380, () => { quitar(); cable(); btn.classList.remove('volviendo'); });
    obj.classList.remove('cerca');
  };
  btn.addEventListener('pointerup', soltar);
  btn.addEventListener('pointercancel', soltar);

  // alternativa sin arrastrar: clic (o Enter) en la pieza y luego en el objetivo
  btn.addEventListener('click', () => {
    if (movio) { movio = false; return; }   // venía de un arrastre: ese "clic" no cuenta
    if (terminado) return;
    elegido = !elegido;
    btn.classList.toggle('elegida', elegido);
    obj.classList.toggle('cerca', elegido);
    if (elegido) { sonar.clic(); obj.focus({ preventScroll: true }); }
  });
  const usarObjetivo = () => { if (elegido && !terminado) { sonar.acierto(); encajar(); } };
  obj.addEventListener('click', usarObjetivo);
  obj.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); usarObjetivo(); } });

  cable();
  const alCambiar = () => cable();
  window.addEventListener('resize', alCambiar);
  alLimpiar(() => window.removeEventListener('resize', alCambiar));
}
