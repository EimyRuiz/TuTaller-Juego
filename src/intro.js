// ============================================================
//  intro.js → cinemática corta (unos 14 s) hecha con SVG y animaciones CSS
//
//  Línea de tiempo (las animaciones están en style.css, sección "INTRO"):
//    0.0 s  el carro avanza por la avenida de noche
//    2.4 s  aparece el tablero: se enciende la luz "check engine"
//    5.6 s  el carro se detiene, prenden las estacionarias y sale humo del capó
//    7.3 s  llega la grúa en reversa
//    9.8 s  engancha el carro y lo levanta
//   10.9 s  la grúa se lo lleva al taller
//   14.0 s  pasa sola al escáner (o antes, con el botón SALTAR o la tecla Esc)
// ============================================================
import { LITE } from './config.js';
import { azarFijo } from './util.js';
import { carroSVG, gruaSVG, icono } from './graficos.js';

export const DURACION_INTRO = 14300;   // milisegundos hasta pasar al escáner

// edificios con ventanas encendidas (siempre iguales gracias a la semilla)
function ciudad() {
  const r = azarFijo(20240611);
  let lejos = '', cerca = '', ventanas = '';
  // capa lejana: edificios altos
  for (let x = -20; x < 1220;) {
    const an = 60 + r() * 90, al = 150 + r() * 230, y = 470 - al;
    lejos += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${an.toFixed(0)}" height="${al.toFixed(0)}"/>`;
    if (r() < 0.3) lejos += `<rect x="${(x + an / 2 - 1).toFixed(0)}" y="${(y - 26).toFixed(0)}" width="2" height="26"/>`;   // antena
    for (let vy = y + 14; vy < 452; vy += 22) {
      for (let vx = x + 9; vx < x + an - 12; vx += 15) {
        if (r() > (LITE ? 0.2 : 0.32)) continue;
        const tibia = r() < 0.78;
        const parpadea = !LITE && r() < 0.07 ? ` class="parpadea" style="animation-delay:${(r() * 6).toFixed(1)}s"` : '';
        ventanas += `<rect x="${vx.toFixed(0)}" y="${vy.toFixed(0)}" width="7" height="10" fill="${tibia ? '#ffcf7a' : '#8fd6ff'}" opacity="${(0.3 + r() * 0.55).toFixed(2)}"${parpadea}/>`;
      }
    }
    x += an + 4 + r() * 12;
  }
  // capa cercana: edificios bajos, más oscuros
  for (let x = -40; x < 1240;) {
    const an = 90 + r() * 120, al = 60 + r() * 110;
    cerca += `<rect x="${x.toFixed(0)}" y="${(470 - al).toFixed(0)}" width="${an.toFixed(0)}" height="${al.toFixed(0)}"/>`;
    x += an + r() * 30;
  }
  return { lejos, cerca, ventanas };
}

// estrellas del cielo (algunas titilan)
function estrellas() {
  const r = azarFijo(77);
  let s = '';
  const n = LITE ? 22 : 80;
  for (let i = 0; i < n; i++) {
    const t = !LITE && i % 3 === 0 ? ` class="titila" style="animation-delay:${(r() * 4).toFixed(1)}s"` : '';
    s += `<circle cx="${(r() * 1200).toFixed(0)}" cy="${(r() * 230).toFixed(0)}" r="${(0.6 + r() * 1.2).toFixed(1)}" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"${t}/>`;
  }
  return s;
}

// postes de luz con su halo y el reflejo en la calle
function postes() {
  let p = '';
  [90, 450, 810, 1170].forEach((x) => {
    p += `<rect x="${x - 3}" y="330" width="6" height="140" fill="#1a1b20"/>
      <path d="M${x},334 q0,-10 12,-10 h22" stroke="#1a1b20" stroke-width="5" fill="none"/>
      <rect x="${x + 26}" y="322" width="22" height="6" rx="2" fill="#fff4d6"/>
      <circle cx="${x + 37}" cy="328" r="70" fill="url(#halo)"/>
      ${LITE ? '' : `<polygon points="${x + 28},328 ${x + 46},328 ${x + 110},520 ${x - 36},520" fill="url(#cono)"/>`}
      <ellipse cx="${x + 37}" cy="528" rx="70" ry="9" fill="#fff4d6" opacity=".08"/>`;
  });
  return p;
}

export function introHTML() {
  const c = ciudad();
  // pantalla vertical (celular parado): con "slice" solo se vería un pedacito del centro y el carro
  // quedaría cortado. Con "meet" se ve la escena completa (franja en el centro).
  // En computador y en horizontal sigue igual que antes ("slice" = llena toda la pantalla).
  const vertical = window.innerHeight > window.innerWidth * 1.1;
  return `
  <div class="intro" role="img" aria-label="Un carro se vara de noche en la ciudad, se enciende la luz del motor y una grúa lo lleva al taller">
    <svg class="intro-svg" viewBox="0 0 1200 600" preserveAspectRatio="${vertical ? 'xMidYMid meet' : 'xMidYMid slice'}">
      <defs>
        <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#03040a"/><stop offset=".65" stop-color="#0b0b18"/><stop offset="1" stop-color="#2a0b14"/>
        </linearGradient>
        <radialGradient id="luna"><stop offset="0" stop-color="#dfe9ff" stop-opacity=".5"/><stop offset="1" stop-color="#dfe9ff" stop-opacity="0"/></radialGradient>
        <radialGradient id="halo"><stop offset="0" stop-color="#fff1c9" stop-opacity=".45"/><stop offset="1" stop-color="#fff1c9" stop-opacity="0"/></radialGradient>
        <linearGradient id="cono" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c9" stop-opacity=".18"/><stop offset="1" stop-color="#fff1c9" stop-opacity="0"/></linearGradient>
        <linearGradient id="edif" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121628"/><stop offset="1" stop-color="#0a0c16"/></linearGradient>
        <filter id="desenfoque" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
      </defs>
      <rect width="1200" height="600" fill="url(#cielo)"/>
      <g>${estrellas()}</g>
      <circle cx="985" cy="92" r="120" fill="url(#luna)"/>
      <circle cx="985" cy="92" r="30" fill="#e8eeff"/><circle cx="975" cy="84" r="6" fill="#cfd8ee"/><circle cx="995" cy="102" r="4" fill="#cfd8ee"/>
      <g fill="url(#edif)">${c.lejos}</g>
      <g>${c.ventanas}</g>
      <g fill="#07080d">${c.cerca}</g>
      <rect x="0" y="462" width="1200" height="10" fill="#17171d"/>
      <rect x="0" y="472" width="1200" height="128" fill="#0b0b0f"/>
      <line x1="0" y1="562" x2="1200" y2="562" stroke="#d8d8d8" stroke-opacity=".45" stroke-width="4" stroke-dasharray="44 34"/>
      ${postes()}
      <!-- el carro: el grupo de afuera se mueve con CSS; el de adentro lo ubica y escala.
           Para levantarlo girando sobre la llanta de atrás (x=80, y=90): se corre a ese punto,
           se gira (i-alza) y se devuelve. Así el giro queda exacto en el centro de la llanta. -->
      <g class="i-carro"><g transform="translate(0,377) scale(1.2)"><g transform="translate(80,90)"><g class="i-alza"><g transform="translate(-80,-90)">${carroSVG('ic')}</g></g></g></g></g>
      <!-- la grúa -->
      <g class="i-grua"><g transform="translate(700,370)">${gruaSVG()}</g></g>
    </svg>

    <!-- tablero con la luz de falla del motor -->
    <div class="i-tablero" aria-hidden="true">
      <svg viewBox="0 0 200 116">
        <path d="M20,100 A80,80 0 0 1 180,100" fill="none" stroke="#1d2a3a" stroke-width="10"/>
        <path d="M20,100 A80,80 0 0 1 180,100" fill="none" stroke="#35b4ff" stroke-width="2" stroke-dasharray="2 10"/>
        <text x="100" y="80" text-anchor="middle" class="i-kmh">km/h</text>
        <line class="i-aguja" x1="100" y1="100" x2="100" y2="34" stroke="#ff3b47" stroke-width="3" stroke-linecap="round"/>
        <circle cx="100" cy="100" r="6" fill="#ddd"/>
      </svg>
      <div class="i-check">${icono.checkMotor}<span>CHECK</span></div>
    </div>

    <!-- textos cortos -->
    <div class="i-leyendas" aria-live="polite">
      <p class="i-ley" style="--d:.2s;--t:2.2s"><small>23:48 · Avenida principal</small>Un familiar deportivo vuelve a casa…</p>
      <p class="i-ley" style="--d:2.5s;--t:3.1s"><small>Tablero</small>¡Se encendió la luz del motor!</p>
      <p class="i-ley" style="--d:5.7s;--t:1.6s"><small>Avería</small>Pierde potencia y se apaga. Sale humo.</p>
      <p class="i-ley" style="--d:7.4s;--t:3.4s"><small>Asistencia</small>Llega la grúa…</p>
      <p class="i-ley fin" style="--d:10.9s"><small>Rumbo al taller</small>Ahora te toca a ti: ¡diagnostícalo!</p>
    </div>

    <div class="i-negro"></div>
    <button class="btn-saltar" id="saltar" type="button" data-principal>SALTAR <kbd>Esc</kbd></button>
  </div>`;
}
