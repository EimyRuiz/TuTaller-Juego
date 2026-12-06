// ============================================================
//  graficos.js → dibujos originales en SVG (carro, grúa e íconos)
//  No se usan imágenes ni logos: todo son formas dibujadas con código.
// ============================================================
import { LITE } from './config.js';

// ---------- Carro familiar deportivo (vista de lado, el frente mira a la derecha) ----------
// Medidas locales: 0 a 360 de ancho; las llantas tocan el piso en y ≈ 119.
const CUERPO = 'M10,80 L10,60 Q11,48 24,44 L42,24 Q48,15 62,14 L214,13 Q232,13 248,23 L286,43 Q330,48 348,56 Q357,60 357,72 L355,86 Q353,92 345,92 L314,92 A34,34 0 0 0 246,92 L114,92 A34,34 0 0 0 46,92 L20,92 Q10,92 10,84 Z';
const VIDRIO_ATRAS = 'M48,42 L63,22 Q67,19 75,19 L148,19 L148,42 Z';
const VIDRIO_FRENTE = 'M156,42 L156,19 L212,19 Q226,19 238,27 L262,42 Z';

// una llanta con rin de 5 radios. El grupo "rueda" es el que gira (por eso va DENTRO del translate)
function rueda(cx) {
  let radios = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 * Math.PI) / 180;
    radios += `<line x1="0" y1="0" x2="${(Math.cos(a) * 18).toFixed(1)}" y2="${(Math.sin(a) * 18).toFixed(1)}"/>`;
  }
  return `<g transform="translate(${cx},90)">
    <circle r="29" fill="#0c0c0e"/>
    <circle r="27" fill="none" stroke="#222327" stroke-width="2"/>
    <g class="rueda">
      <circle r="20" fill="#26282d" stroke="#a7adb5" stroke-width="1.6"/>
      <g stroke="#cfd4db" stroke-width="4" stroke-linecap="round">${radios}</g>
      <circle r="5" fill="#e3e6ea"/>
    </g>
    <path d="M-9,-16 A18,18 0 0 1 9,-16" stroke="#d31f2a" stroke-width="5" fill="none" stroke-linecap="round"/>
  </g>`;
}

// carro completo con color, vidrios, luces, humo e intermitentes (para la intro)
export function carroSVG(id, pintura = '#b3121c') {
  const humo = LITE ? 3 : 7;          // en modo ligero, menos nubes de humo
  let nubes = '';
  for (let i = 0; i < humo; i++) nubes += `<circle class="humo" cx="${300 + (i % 3) * 8}" cy="40" r="${10 + (i % 3) * 3}" style="--i:${i}"/>`;
  return `
  <defs>
    <linearGradient id="${id}-pint" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ef4650"/><stop offset=".35" stop-color="${pintura}"/><stop offset="1" stop-color="#4a050a"/>
    </linearGradient>
    <linearGradient id="${id}-vid" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3a5675"/><stop offset=".5" stop-color="#101a28"/><stop offset="1" stop-color="#060a11"/>
    </linearGradient>
    <linearGradient id="${id}-haz" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#eaf6ff" stop-opacity=".55"/><stop offset="1" stop-color="#eaf6ff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <ellipse cx="182" cy="120" rx="176" ry="7" fill="#000" opacity=".65"/>
  ${LITE ? '' : `<polygon class="haz" points="352,62 560,34 560,104" fill="url(#${id}-haz)"/>`}
  <g class="humos" ${LITE ? '' : 'filter="url(#desenfoque)"'}>${nubes}</g>
  <path d="${CUERPO}" fill="url(#${id}-pint)" stroke="#2a0306" stroke-width="1"/>
  <path d="M28,58 Q140,50 330,55" stroke="rgba(255,255,255,.4)" stroke-width="2" fill="none"/>
  <path d="M62,12 L210,11" stroke="#1d1d21" stroke-width="3" stroke-linecap="round"/>
  <path d="${VIDRIO_ATRAS}" fill="url(#${id}-vid)"/>
  <path d="${VIDRIO_FRENTE}" fill="url(#${id}-vid)"/>
  <path d="M70,22 L60,40 L74,40 L86,22 Z M170,22 L162,40 L172,40 L182,22 Z" fill="#fff" opacity=".12"/>
  <path d="M152,44 L152,88 M236,44 Q240,68 238,88" stroke="rgba(0,0,0,.45)" stroke-width="1.4" fill="none"/>
  <rect x="126" y="50" width="15" height="3" rx="1.5" fill="#2a0306"/><rect x="208" y="50" width="15" height="3" rx="1.5" fill="#2a0306"/>
  <path d="M248,40 l15,-4 l2,8 l-13,2 z" fill="${pintura}" stroke="#2a0306" stroke-width=".8"/>
  <path d="M114,89 L246,89" stroke="#141417" stroke-width="5"/>
  <path d="M338,74 L356,74 L355,85 L342,85 Z" fill="#101012"/>
  <path d="M334,56 L354,61 L353,67 L336,64 Z" fill="#eaf6ff" class="faro"/>
  <path d="M336,66 L352,68" stroke="#bfe6ff" stroke-width="1.5"/>
  <path d="M10,51 L23,49 L23,60 L10,62 Z" fill="#7a0a12"/>
  <path d="M10,51 L23,49 L23,60 L10,62 Z" fill="#ff2a3a" class="stop"/>
  <ellipse cx="24" cy="90" rx="6" ry="3" fill="#1b1b1e" stroke="#777" stroke-width="1"/>
  <circle cx="349" cy="60" r="4" fill="#ffb21f" class="intermitente"/>
  <circle cx="13" cy="56" r="4" fill="#ffb21f" class="intermitente"/>
  ${rueda(80)}${rueda(280)}`;
}

// contorno del carro en azul (para el escáner holográfico)
export function carroContorno() {
  return `<svg viewBox="0 0 370 130" class="contorno" aria-hidden="true">
    <path d="${CUERPO}" />
    <path d="${VIDRIO_ATRAS}" /><path d="${VIDRIO_FRENTE}" />
    <path d="M152,44 L152,88 M236,44 Q240,68 238,88 M28,58 Q140,50 330,55" />
    <circle cx="80" cy="90" r="27"/><circle cx="80" cy="90" r="16"/>
    <circle cx="280" cy="90" r="27"/><circle cx="280" cy="90" r="16"/>
    <rect class="zona-tcm" x="150" y="70" width="44" height="16" rx="3"/>
    <rect class="zona-ecm" x="292" y="50" width="38" height="18" rx="3"/>
  </svg>`;
}

// ---------- Grúa (vista de lado, la cabina mira a la derecha y el gancho queda a la izquierda) ----------
// Medidas locales: 0 a 400 de ancho; las llantas tocan el piso en y = 150.
function ruedaGrua(cx) {
  return `<g transform="translate(${cx},120)"><circle r="30" fill="#0c0c0e"/>
    <g class="rueda-grua"><circle r="18" fill="#3a3c42" stroke="#9aa0a8" stroke-width="2"/>
    <path d="M0,-17 L0,17 M-17,0 L17,0" stroke="#bfc4cb" stroke-width="3"/><circle r="5" fill="#ddd"/></g></g>`;
}
export function gruaSVG() {
  return `
  <defs>
    <pattern id="franjas" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="16" height="16" fill="#e6a21a"/><rect width="8" height="16" fill="#1b1b1b"/>
    </pattern>
    <radialGradient id="baliza-luz"><stop offset="0" stop-color="#ffb21f" stop-opacity=".9"/><stop offset="1" stop-color="#ffb21f" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="200" cy="151" rx="210" ry="7" fill="#000" opacity=".65"/>
  <path d="M230,70 L64,26 L54,36 L220,82 Z" fill="#c98a12" stroke="#5b3d05"/>
  <path d="M58,32 L-4,94" stroke="#9aa0a8" stroke-width="2.5"/>
  <path d="M-4,94 q-8,0 -8,8 q0,8 8,8" stroke="#cfd4db" stroke-width="4" fill="none"/>
  <rect x="-16" y="104" width="76" height="8" rx="2" fill="#2b2b2f"/>
  <rect x="40" y="96" width="360" height="16" fill="#1e1e22"/>
  <rect x="40" y="70" width="232" height="26" fill="url(#franjas)" stroke="#5b3d05"/>
  <path d="M270,96 L270,30 Q270,22 278,22 L340,22 Q350,22 356,30 L384,62 Q392,66 396,72 L396,96 Z" fill="#e9e9ee" stroke="#9aa0a8"/>
  <path d="M282,32 L338,32 L360,60 L282,60 Z" fill="#14212f"/>
  <path d="M290,34 L304,34 L296,58 L286,58 Z" fill="#fff" opacity=".15"/>
  <text x="292" y="84" font-size="11" font-weight="700" fill="#d31f2a" font-family="Segoe UI, Arial, sans-serif" letter-spacing="1">GRÚA 24H</text>
  <rect x="300" y="13" width="26" height="9" rx="3" fill="#ffb21f" class="baliza"/>
  ${LITE ? '' : '<circle cx="313" cy="17" r="26" fill="url(#baliza-luz)" class="baliza"/>'}
  <rect x="390" y="74" width="8" height="8" fill="#eaf6ff"/>
  <rect x="40" y="76" width="6" height="12" fill="#ff2a3a"/>
  ${ruedaGrua(110)}${ruedaGrua(330)}`;
}

// ---------- Íconos (24 o 48 de ancho). Usan currentColor: toman el color del texto ----------
function engranaje() {
  const n = 9, r1 = 15, r2 = 20, w = Math.PI / n * 0.55;
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = (i * 2 * Math.PI) / n;
    const p = [[r1, t - w * 1.25], [r2, t - w * 0.7], [r2, t + w * 0.7], [r1, t + w * 1.25]];
    p.forEach(([r, a], k) => { d += (i === 0 && k === 0 ? 'M' : 'L') + (24 + r * Math.cos(a)).toFixed(1) + ',' + (24 + r * Math.sin(a)).toFixed(1); });
  }
  return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="${d}Z"/><circle cx="24" cy="24" r="6"/></svg>`;
}
function chip() {
  let pines = '';
  for (let i = 0; i < 3; i++) {
    const k = 17 + i * 7;
    pines += `M${k},6v6M${k},36v6M6,${k}h6M36,${k}h6`;
  }
  return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="12" y="12" width="24" height="24" rx="3"/><rect x="18" y="18" width="12" height="12" rx="1.5"/><path d="${pines}"/></svg>`;
}

const SVG = (cuerpo, extra = '') => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" ${extra}>${cuerpo}</svg>`;

export const icono = {
  bateria: SVG('<rect x="6" y="14" width="36" height="26" rx="4"/><path d="M13 14v-4h7v4M28 14v-4h7v4M13 27h8M17 23v8M28 27h8"/>'),
  fusibles: SVG('<rect x="13" y="8" width="22" height="24" rx="3"/><path d="M19 32v9M29 32v9M18 20h12M24 14v12"/>'),
  aceite: SVG('<path d="M7 22h21l8-6 6 2-10 15H11a4 4 0 0 1-4-4z"/><path d="M13 22v-5h8v5"/><path d="M43 30c0 2-1.4 3.5-3 3.5S37 32 37 30s3-5 3-5 3 3 3 5z"/>'),
  cableado: SVG('<path d="M5 37c9 0 9-13 17-13h4"/><rect x="26" y="17" width="10" height="14" rx="2"/><path d="M36 21h6M36 27h6"/>'),
  engranaje: engranaje(),
  chip: chip(),
  corazon: '<svg viewBox="0 0 48 48"><path d="M24 41s-15-8.6-15-19.6A8.4 8.4 0 0 1 24 16a8.4 8.4 0 0 1 15 5.4C39 32.4 24 41 24 41z"/></svg>',
  checkMotor: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M9 19h5v-4h5v-3h10v3h4l4 4h3v-3h4v16h-4v-3h-3l-5 6H17l-3-4H9z"/></svg>',
  pista: SVG('<path d="M18 35h12M19 40h10M24 6a12 12 0 0 0-7 21.7c1.3 1 2 2.3 2 3.8V35h10v-3.5c0-1.5.7-2.8 2-3.8A12 12 0 0 0 24 6z"/>'),
  sonidoSi: SVG('<path d="M8 19h7l10-8v26l-10-8H8z"/><path d="M32 17a10 10 0 0 1 0 14M37 12a17 17 0 0 1 0 24"/>'),
  sonidoNo: SVG('<path d="M8 19h7l10-8v26l-10-8H8z"/><path d="M33 19l10 10M43 19L33 29"/>'),
  monitor: SVG('<rect x="4" y="7" width="40" height="27" rx="3"/><path d="M17 42h14M24 34v8"/>'),
  jugar: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M16 10l24 14-24 14z"/></svg>',
  llave: SVG('<path d="M30 6a10 10 0 0 0-9 14L7 34l7 7 14-14a10 10 0 0 0 13-12l-6 6-6-2-2-6 6-6a10 10 0 0 0-3-1z"/>'),
  estrella: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M24 5l5.6 12.2 13.4 1.4-10 9 2.9 13.2L24 34l-11.9 6.8L15 27.6l-10-9 13.4-1.4z"/></svg>',
};
