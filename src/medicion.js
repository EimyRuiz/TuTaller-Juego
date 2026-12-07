// ============================================================
//  medicion.js → relojes de medición (tipo velocímetro) y la "sonda" que hay que mantener presionada
//
//  Los relojes son SVG con marcas NEUTRALES (solo números): no hay zonas verdes o rojas que delaten
//  la respuesta. El jugador lee el valor y decide si explica el código.
// ============================================================
import { cadaCuadro } from './motor.js';

const GIRO = 120;              // la aguja va de -120° (mínimo) a +120° (máximo)
const CX = 100, CY = 108, R = 80;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ¿el puntero (dedo o ratón) está fuera del elemento? margen = píxeles de tolerancia alrededor
export function fuera(el, e, margen = 0) {
  const r = el.getBoundingClientRect();
  return e.clientX < r.left - margen || e.clientX > r.right + margen || e.clientY < r.top - margen || e.clientY > r.bottom + margen;
}
export const angulo = (v, min, max) => -GIRO + 2 * GIRO * ((clamp(v, min, max) - min) / (max - min));
const punto = (ang, r) => {
  const a = ((ang - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};

// dibuja un reloj: min, max, marcas (números que se escriben), unidad y título
export function relojSVG({ min, max, marcas, unidad, titulo }) {
  let rayas = '';
  const pasos = 24;
  for (let i = 0; i <= pasos; i++) {
    const v = min + ((max - min) * i) / pasos;
    const larga = i % 4 === 0;
    const [x1, y1] = punto(angulo(v, min, max), R);
    const [x2, y2] = punto(angulo(v, min, max), R - (larga ? 12 : 6));
    rayas += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${larga ? 'raya-l' : 'raya'}"/>`;
  }
  const numeros = marcas.map((v) => {
    const [x, y] = punto(angulo(v, min, max), R - 24);
    return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" class="reloj-marca">${String(v).replace('.', ',')}</text>`;
  }).join('');
  const [ax, ay] = punto(-GIRO, R);
  const [bx, by] = punto(GIRO, R);
  return `<svg class="reloj" viewBox="0 0 200 160" aria-hidden="true">
    <path d="M${ax.toFixed(1)},${ay.toFixed(1)} A${R},${R} 0 1 1 ${bx.toFixed(1)},${by.toFixed(1)}" class="reloj-arco"/>
    ${rayas}${numeros}
    <text x="${CX}" y="${CY - 30}" class="reloj-titulo">${titulo}</text>
    <text x="${CX}" y="${CY + 30}" class="lectura-num">--</text>
    <text x="${CX}" y="${CY + 44}" class="reloj-unidad">${unidad}</text>
    <line class="aguja" x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - R + 14}" transform="rotate(${-GIRO} ${CX} ${CY})"/>
    <circle cx="${CX}" cy="${CY}" r="6" class="reloj-centro"/>
  </svg>`;
}

// controla la aguja de un reloj: se mueve suave hacia el valor objetivo, con "temblor" mientras no está estable
export function controlReloj(svg, { min, max, dec = 1 }) {
  const aguja = svg.querySelector('.aguja');
  const num = svg.querySelector('.lectura-num');
  let actual = min, objetivo = min, temblor = 0, texto = '--', ruido = 0;
  cadaCuadro((dt) => {
    // el ruido cambia poco a poco (así la aguja "busca" el valor en vez de saltar)
    ruido += ((Math.random() - 0.5) * 2 - ruido) * Math.min(1, dt / 90);
    const meta = objetivo + ruido * temblor;
    actual += (meta - actual) * Math.min(1, dt / 140);
    aguja.setAttribute('transform', `rotate(${angulo(actual, min, max).toFixed(1)} ${CX} ${CY})`);
    num.textContent = texto !== null ? texto : clamp(actual, min, max).toFixed(dec).replace('.', ',');
  });
  return {
    // mientras se mantiene la sonda: k va de 0 a 1 y el temblor baja hasta desaparecer
    midiendo(v, k) { objetivo = v; temblor = (max - min) * 0.3 * (1 - k); texto = null; },
    fijar(v) { objetivo = v; temblor = 0; texto = null; },
    inestable() { objetivo = min + (max - min) * 0.15; temblor = (max - min) * 0.22; texto = 'INESTABLE'; },
    reposo() { objetivo = min; temblor = 0; texto = '--'; },
  };
}

// "sonda": hay que MANTENER presionado el botón (o Enter / Espacio) durante ms milisegundos.
// Si se suelta antes, la lectura queda inestable y hay que volver a medir.
export function sonda(boton, { ms = 1500, alEmpezar, alProgreso, alListo, alInestable }) {
  let t = 0, apretado = false, listo = false;
  const bajar = () => {
    if (listo || apretado) return;
    apretado = true; t = 0;
    boton.classList.add('midiendo');
    if (alEmpezar) alEmpezar();
  };
  const subir = () => {
    if (!apretado) return;
    apretado = false;
    boton.classList.remove('midiendo');
    boton.style.setProperty('--k', '0');
    if (!listo && alInestable) alInestable();
  };
  boton.addEventListener('pointerdown', (e) => { e.preventDefault(); bajar(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => boton.addEventListener(ev, subir));
  // con el dedo el navegador "pega" el toque al botón y a veces no avisa cuando el dedo sale:
  // por eso revisamos nosotros si el dedo sigue encima del botón (con 12 px de margen)
  boton.addEventListener('pointermove', (e) => { if (apretado && fuera(boton, e, 12)) subir(); });
  boton.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) bajar(); }
  });
  boton.addEventListener('keyup', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); subir(); }
  });
  cadaCuadro((dt) => {
    if (!apretado || listo) return;
    t += dt;
    const k = Math.min(1, t / ms);
    boton.style.setProperty('--k', k.toFixed(3));
    if (alProgreso) alProgreso(k);
    if (k >= 1) {
      listo = true; apretado = false;
      boton.classList.remove('midiendo');
      boton.classList.add('medido');
      if (alListo) alListo();
    }
  });
  // marcar(true) = esta medición ya está hecha · marcar(false) = se puede volver a medir (por ejemplo, al cambiar de modo)
  return {
    marcar(si) { listo = si; boton.classList.toggle('medido', si); boton.style.setProperty('--k', si ? '1' : '0'); },
  };
}
