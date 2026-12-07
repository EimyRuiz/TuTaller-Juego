// ============================================================
//  retos.js → mini retos de reparación (el tiempo lo da config.js, con variaciones al azar)
//
//    llenar    → mantener presionado y SOLTAR dentro de una zona que cambia de lugar.
//                Si te pasas, el aceite se derrama: pierdes puntos y la zona se mueve.
//    orden     → 6 pasos: 4 correctos (en orden) y 2 trampas que no se deben tocar.
//    arrastrar → varias piezas y varios enchufes/espacios: solo una combinación es correcta,
//                y se deduce de la ficha visible (número de pines o amperaje y número de fusible).
//
//  iniciarReto(zona, reto, { listo, penalizar, empezar }) dibuja el reto dentro de "zona".
//    listo()                → el reto se superó
//    penalizar(puntos, msg) → el jugador cometió un error que cuesta puntos (no vidas)
//    empezar()              → primer toque del jugador: ahí arranca el reloj (antes está congelado)
//  El reloj y los reintentos los maneja juego.js.
// ============================================================
import { LITE, PUNTOS } from './config.js';
import { $, $$, kw, barajar } from './util.js';
import { cadaCuadro, esperar, alLimpiar, estaPausado } from './motor.js';
import { arrastrable } from './arrastre.js';
import { sonar } from './audio.js';
import { icono } from './graficos.js';
import { fuera } from './medicion.js';

export function iniciarReto(zona, reto, eventos) {
  zona.classList.remove('reto-ok', 'reto-tiempo');
  if (reto.tipo === 'llenar') return retoLlenar(zona, reto, eventos);
  if (reto.tipo === 'orden') return retoOrden(zona, reto, eventos);
  return retoArrastrar(zona, reto, eventos);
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
// posición de un elemento relativa a la zona del reto (para las chispas)
function centroEn(zona, el) {
  const r = el.getBoundingClientRect(), z = zona.getBoundingClientRect();
  return [r.left - z.left + r.width / 2, r.top - z.top + r.height / 2];
}

// ---------------------------------------------------------- LLENAR
function retoLlenar(zona, reto, { listo, penalizar, empezar }) {
  zona.innerHTML = `
    <div class="reto-llenar">
      <div class="tanque" id="tanque" aria-hidden="true">
        <div class="tanque-zona" id="zona-obj"><span>SOLTAR AQUÍ</span></div>
        <div class="tanque-liquido" id="liquido">${LITE ? '' : '<span class="burbuja"></span><span class="burbuja"></span><span class="burbuja"></span><span class="burbuja"></span>'}</div>
      </div>
      <div class="llenar-lado">
        <p class="llenar-etiqueta">${reto.etiqueta}</p>
        <p class="llenar-pct" id="pct">0%</p>
        <p class="llenar-meta" id="meta"></p>
        <button class="btn btn-grande btn-mantener" id="mantener" type="button">${icono.aceite} MANTÉN Y SUELTA</button>
        <p class="llenar-nota solo-teclado">También con la tecla <kbd>Enter</kbd>: mantenla y suéltala en la zona.</p>
        <p class="llenar-nota solo-tactil">Mantén el dedo encima. Si el dedo se sale del botón, se suelta.</p>
      </div>
    </div>`;
  const tanque = $('#tanque', zona), liquido = $('#liquido', zona), pct = $('#pct', zona), boton = $('#mantener', zona);
  const zonaObj = $('#zona-obj', zona), meta = $('#meta', zona);
  const ALTO = 10;                 // alto de la zona objetivo (en %)
  let desde = 0;                   // dónde empieza la zona objetivo (en %)
  let nivel = 0, presionado = false, terminado = false;

  // la zona objetivo aparece en otra altura en cada intento
  function nuevaZona() {
    desde = Math.round(38 + Math.random() * 44);           // entre 38 % y 82 %
    zonaObj.style.bottom = desde + '%';
    zonaObj.style.height = ALTO + '%';
    meta.textContent = `Objetivo: entre ${desde}% y ${desde + ALTO}%`;
  }
  nuevaZona();

  const subir = () => { if (terminado) return; empezar(); presionado = true; boton.classList.add('activo'); liquido.classList.add('llenando'); };
  // al soltar: si el nivel está dentro de la zona, ¡listo!
  const soltar = () => {
    if (!presionado) return;
    presionado = false;
    boton.classList.remove('activo'); liquido.classList.remove('llenando');
    if (terminado) return;
    if (nivel >= desde && nivel <= desde + ALTO) {
      terminado = true;
      boton.disabled = true;
      boton.textContent = '¡NIVEL CORRECTO!';
      zona.classList.add('reto-ok');
      const [x, y] = centroEn(zona, zonaObj);
      chispas(zona, x, y);
      listo();
    }
  };
  // con el dedo: pointerdown = empieza a llenar · levantar el dedo (o sacarlo del botón) = suelta
  boton.addEventListener('pointerdown', (e) => { e.preventDefault(); subir(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => boton.addEventListener(ev, soltar));
  boton.addEventListener('pointermove', (e) => { if (presionado && fuera(boton, e, 12)) soltar(); });
  // teclado: Enter sostenido (con "captura" para que no active otro botón). Al terminar, Enter queda libre.
  // (si hay una ventana abierta —pausa, pista, instrucciones— Enter es para sus botones, no para llenar)
  const abajo = (e) => { if (e.key === 'Enter' && !terminado && !estaPausado()) { e.preventDefault(); if (!e.repeat) subir(); } };
  const arriba = (e) => { if (e.key === 'Enter' && !terminado && !estaPausado()) { e.preventDefault(); soltar(); } };
  window.addEventListener('keydown', abajo, true);
  window.addEventListener('keyup', arriba, true);
  alLimpiar(() => { window.removeEventListener('keydown', abajo, true); window.removeEventListener('keyup', arriba, true); });

  cadaCuadro((dt) => {
    if (terminado || !presionado) return;
    // el aceite sube cada vez más rápido: hay que soltar a tiempo
    nivel += (32 + nivel * 0.45) * (dt / 1000);
    if (nivel > desde + ALTO) {
      // ¡derrame! se pierde puntos, el tanque se vacía y la zona cambia de lugar
      presionado = false;
      boton.classList.remove('activo'); liquido.classList.remove('llenando');
      nivel = 0;
      tanque.classList.remove('derrame'); void tanque.offsetWidth; tanque.classList.add('derrame');
      penalizar(PUNTOS.derrame, '<b>¡Se derramó!</b> Te pasaste de la zona. El nivel vuelve a empezar en otra altura.');
      nuevaZona();
    }
    liquido.style.height = Math.min(100, nivel).toFixed(1) + '%';
    pct.textContent = Math.round(nivel) + '%';
  });
  // también se dibuja el nivel cuando no se presiona (para que se vea quieto)
  liquido.style.height = '0%';
}

// ---------------------------------------------------------- ORDEN (con trampas)
function retoOrden(zona, reto, { listo, penalizar, empezar }) {
  const fichas = barajar([
    ...reto.pasos.map((t, i) => ({ t, i, trampa: false })),
    ...reto.trampas.map((x) => ({ t: x.texto, trampa: true, porque: x.porque })),
  ]);
  zona.innerHTML = `
    <div class="reto-orden">
      <ol class="orden-casillas">${reto.pasos.map((_, i) => `<li class="casilla"><b>${i + 1}</b><span>…</span></li>`).join('')}</ol>
      <div class="orden-fichas">${fichas.map((f, k) => `<button class="ficha entra" style="--i:${k}" type="button" data-k="${k}" data-num="${k + 1}"><kbd>${k + 1}</kbd><span>${kw(f.t)}</span></button>`).join('')}</div>
    </div>`;
  const casillas = $$('.casilla', zona);
  const lista = $('.orden-casillas', zona);
  let siguiente = 0;
  // probar una ficha (con clic, tecla o soltándola sobre la lista). Devuelve true si era la correcta.
  function probar(b) {
    empezar();
    const f = fichas[+b.dataset.k];
    if (f.trampa) {
      // paso trampa: se marca, se explica y cuesta puntos
      b.disabled = true;
      b.classList.add('trampa');
      penalizar(PUNTOS.trampa, `<b>¡Trampa!</b> ${kw(f.porque)}`);
      return false;
    }
    if (f.i === siguiente) {
      sonar.bip();
      b.disabled = true;
      b.classList.add('usada');
      const cas = casillas[siguiente];
      $('span', cas).innerHTML = kw(reto.pasos[siguiente]);
      cas.classList.add('llena');
      siguiente++;
      if (siguiente === reto.pasos.length) {
        zona.classList.add('reto-ok');
        const [x, y] = centroEn(zona, cas);
        chispas(zona, x, y);
        listo();
      }
      return true;
    }
    // paso correcto pero antes de tiempo
    b.classList.remove('mal'); void b.offsetWidth; b.classList.add('mal');
    penalizar(PUNTOS.fueraDeOrden, 'Ese paso es correcto, pero va <b>después</b>.');
    return false;
  }
  $$('.ficha', zona).forEach((b) => {
    b.addEventListener('click', () => probar(b));
    // también se puede arrastrar la ficha hasta la lista de pasos
    const a = arrastrable(b, {
      destinos: () => [lista],
      alTocar: empezar,
      alSoltar: () => { const ok = probar(b); if (ok) a.reiniciar(); return ok; },
    });
  });
}

// ---------------------------------------------------------- ARRASTRAR (varias piezas y varios destinos)
// Arma las piezas, los destinos y la ficha de pista según el caso (con datos al azar en cada intento)
function armarArrastre(reto) {
  if (reto.pieza === 'fusible') {
    // colores de los fusibles planos según su amperaje: 10 A rojo, 15 A azul, 20 A amarillo
    const amps = [{ a: 10, c: 'f-rojo' }, { a: 15, c: 'f-azul' }, { a: 20, c: 'f-amarillo' }];
    const nums = barajar([12, 17, 23, 28, 31, 36, 41]).slice(0, 4);
    const otros = barajar(['LUCES', 'RADIO', 'BCM', 'VIDRIOS']);
    const correcto = nums[0];
    const espacios = barajar([
      { id: 'e0', html: `<span>?</span><em>F${correcto}</em>`, vacio: true, ok: true },
      { id: 'e1', html: `<span>?</span><em>F${nums[1]}</em>`, vacio: true, ok: false },
      { id: 'e2', html: `<span class="f-amarillo">20</span><em>F${nums[2]}</em>`, vacio: false },
      { id: 'e3', html: `<span class="f-rojo">10</span><em>F${nums[3]}</em>`, vacio: false },
    ]);
    return {
      clase: 'es-fusible',
      ficha: `<b>Tapa de la caja de fusibles</b><span>F${correcto} · ${reto.destino} · <b>15 A</b></span><span>F${nums[1]} · ${otros[0]} · 10 A</span>`,
      piezas: barajar(amps).map((x) => ({ id: 'p' + x.a, ok: x.a === 15, html: `<div class="fus-pieza ${x.c}"><span>${x.a}A</span></div>`, nombre: `Fusible de ${x.a} amperios` })),
      destinos: espacios,
      cajaHTML: (destinosHTML) => `<div class="caja-fus"><p>CAJA DE FUSIBLES</p><div class="fus-filas">${destinosHTML}</div></div>`,
      claseDestino: 'fus-slot',
      mensajeMal: (pieza, destino) => (!destino.ok ? 'Ese espacio no es el del ' + reto.destino + '. Revisa el número en la tapa.' : 'Amperaje equivocado: revisa la tapa de la caja.'),
    };
  }
  // conectores con 2, 4 y 6 pines; la red CAN usa 2 cables (CAN-H y CAN-L)
  const tipos = barajar([2, 4, 6]);
  const letras = barajar(['A', 'B', 'C']);
  return {
    clase: 'es-conector',
    ficha: `<b>Ficha del manual</b><span>Conector de la <b>red CAN</b> del ${reto.destino}: <b>2 pines</b> (CAN-H y CAN-L).</span>`,
    piezas: barajar([2, 4, 6]).map((n) => ({ id: 'p' + n, ok: n === 2, html: `<div class="con-pieza">${'<i></i>'.repeat(n)}</div>`, nombre: `Conector de ${n} pines` })),
    destinos: tipos.map((n, k) => ({ id: 'e' + n, ok: n === 2, html: `<span class="socket-letra">${letras[k]}</span><span class="socket-huecos">${'<i></i>'.repeat(n)}</span>` })),
    cajaHTML: (destinosHTML) => `<div class="modulo-caja"><b>${reto.destino}</b><small>módulo</small><div class="sockets">${destinosHTML}</div></div>`,
    claseDestino: 'socket',
    mensajeMal: (pieza, destino) => (!pieza.ok ? 'Ese conector no es el de la red CAN: cuenta sus pines.' : 'Ese enchufe no corresponde: busca el de 2 huecos.'),
  };
}

function retoArrastrar(zona, reto, { listo, penalizar, empezar }) {
  const A = armarArrastre(reto);
  const destinosHTML = A.destinos.map((d, k) => {
    const usable = d.vacio !== false;     // en la caja de fusibles, los espacios llenos no son destino
    return `<div class="${A.claseDestino} ${usable ? 'destino-ok' : 'lleno'}" ${usable ? `role="button" tabindex="0" data-d="${k}" aria-label="Destino ${k + 1}"` : ''} style="--fase:${(Math.random() * 2).toFixed(2)}s">${d.html}</div>`;
  }).join('');
  zona.innerHTML = `
    <div class="reto-arrastrar ${A.clase}" id="area">
      <div class="ficha-pista">${A.ficha}</div>
      <div class="piezas">${A.piezas.map((p, k) => `<button class="pieza" type="button" data-p="${k}" aria-label="${p.nombre}">${p.html}</button>`).join('')}</div>
      <div class="destino">${A.cajaHTML(destinosHTML)}</div>
    </div>`;
  const area = $('#area', zona);
  const botones = $$('.pieza', zona);
  const objetivos = $$('[data-d]', zona);
  let terminado = false, elegida = null;
  const pos = botones.map(() => ({ dx: 0, dy: 0 }));
  const mover = (k) => { botones[k].style.transform = `translate(${pos[k].dx}px, ${pos[k].dy}px)`; };

  // destino más cercano a la pieza (o null si está lejos de todos)
  function destinoCerca(k) {
    const p = botones[k].getBoundingClientRect();
    const cx = p.left + p.width / 2, cy = p.top + p.height / 2;
    let mejor = null, dist = 70;
    objetivos.forEach((o) => {
      const r = o.getBoundingClientRect();
      const d = Math.hypot(cx - (r.left + r.width / 2), cy - (r.top + r.height / 2));
      if (d < dist) { dist = d; mejor = o; }
    });
    return mejor;
  }
  // la pieza vuelve a su lugar
  function volver(k) {
    botones[k].classList.add('volviendo');
    pos[k].dx = 0; pos[k].dy = 0; mover(k);
    esperar(380, () => botones[k].classList.remove('volviendo'));
  }
  // intenta poner la pieza k en el destino o
  function probar(k, o) {
    const pieza = A.piezas[k], destino = A.destinos[+o.dataset.d];
    if (pieza.ok && destino.ok) {
      terminado = true;
      const p = botones[k].getBoundingClientRect(), r = o.getBoundingClientRect();
      pos[k].dx += r.left + r.width / 2 - (p.left + p.width / 2);
      pos[k].dy += r.top + r.height / 2 - (p.top + p.height / 2);
      botones[k].classList.add('encajando');
      mover(k);
      sonar.acierto();
      esperar(420, () => {
        area.classList.add('conectado');
        o.classList.add('correcto');
        zona.classList.add('reto-ok');
        botones.forEach((b) => { b.disabled = true; });
        const [x, y] = centroEn(zona, o);
        chispas(zona, x, y);
        listo();
      });
    } else {
      o.classList.remove('rechazo'); void o.offsetWidth; o.classList.add('rechazo');
      penalizar(PUNTOS.piezaMal, A.mensajeMal(pieza, destino));
      volver(k);
    }
  }
  function elegir(k) {
    elegida = elegida === k ? null : k;
    botones.forEach((b, i) => b.classList.toggle('elegida', i === elegida));
    objetivos.forEach((o) => o.classList.toggle('esperando', elegida !== null));
    if (elegida !== null) sonar.clic();
  }

  // arrastrar con el ratón
  botones.forEach((b, k) => {
    let arrastrando = false, inicio = null, movio = false;
    b.addEventListener('pointerdown', (e) => {
      if (terminado || !e.isPrimary) return;                // un segundo dedo no mueve la pieza
      empezar();
      arrastrando = true; movio = false;
      inicio = { x: e.clientX - pos[k].dx, y: e.clientY - pos[k].dy, cx: e.clientX, cy: e.clientY };
      b.setPointerCapture(e.pointerId);
      b.classList.add('arrastrando');
      b.classList.remove('volviendo');
    });
    b.addEventListener('pointermove', (e) => {
      if (!arrastrando) return;
      if (Math.hypot(e.clientX - inicio.cx, e.clientY - inicio.cy) > 5) movio = true;
      pos[k].dx = e.clientX - inicio.x; pos[k].dy = e.clientY - inicio.y;
      mover(k);
      const cerca = destinoCerca(k);
      objetivos.forEach((o) => o.classList.toggle('cerca', o === cerca));
    });
    const soltar = () => {
      if (!arrastrando) return;
      arrastrando = false;
      b.classList.remove('arrastrando');
      objetivos.forEach((o) => o.classList.remove('cerca'));
      if (!movio) return;                                  // fue un clic: lo maneja "click"
      const o = destinoCerca(k);
      if (o) probar(k, o); else volver(k);
    };
    b.addEventListener('pointerup', soltar);
    b.addEventListener('pointercancel', soltar);
    // sin arrastrar: clic (o Enter) en la pieza y luego en el destino
    b.addEventListener('click', () => {
      if (movio) { movio = false; return; }               // venía de un arrastre
      if (!terminado) { empezar(); elegir(k); }
    });
  });
  const usarDestino = (o) => {
    if (terminado || elegida === null) return;
    const k = elegida;
    elegir(k);   // quita la selección
    probar(k, o);
  };
  objetivos.forEach((o) => {
    o.addEventListener('click', () => usarDestino(o));
    o.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); usarDestino(o); } });
  });
}
