// ============================================================
//  audio.js → sonidos sintetizados con Web Audio (no hay archivos de sonido)
//
//  Empieza en SILENCIO. El sonido solo se crea cuando el jugador hace clic en el botón de sonido
//  (los navegadores no dejan sonar nada antes de un clic del usuario).
//  En celular (sobre todo iPhone) el audio queda "bloqueado" hasta el primer toque: por eso
//  desbloquearAudio() se llama con el primer toque de la pantalla (lo conecta main.js).
// ============================================================
import { almacen } from './util.js';

let ctx = null;                                   // "mezclador" de audio del navegador
let activo = almacen.leer('sonido', false);       // ¿sonido encendido? (se recuerda entre partidas)
let desbloqueado = false;                         // ¿ya sonó el "silencio" que desbloquea el audio en iPhone?

export const sonidoActivo = () => activo;

// prende o apaga el sonido (se llama desde un clic, así el navegador lo permite)
export function alternarSonido() {
  activo = !activo;
  almacen.guardar('sonido', activo);
  if (activo) { preparar(); sonar.clic(); }
  return activo;
}

function preparar() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  // 'suspended' = aún no hubo toque · 'interrupted' = iPhone lo pausó (llamada, otra app…)
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}

// primer toque de la pantalla: si el sonido está encendido, se "despierta" el audio.
// Se reproduce un sonido vacío de 1 muestra: así iPhone y Android dejan sonar lo que venga después.
export function desbloquearAudio() {
  if (!activo) return;
  const c = preparar();
  if (!c || desbloqueado) return;
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
  desbloqueado = true;
}

// un tono simple: frecuencia inicial → final, con subida y bajada de volumen suaves
function tono(f1, f2, dur, tipo = 'sine', vol = 0.06, retraso = 0) {
  if (!activo) return;
  const c = preparar();
  if (!c) return;
  const t0 = c.currentTime + retraso;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(f1, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// catálogo de sonidos del juego
export const sonar = {
  clic: () => tono(900, 700, 0.06, 'triangle', 0.04),
  bip: () => tono(1400, 1400, 0.09, 'square', 0.025),
  escaneo: () => { tono(500, 1600, 0.35, 'sine', 0.03); },
  acierto: () => { tono(660, 660, 0.12, 'triangle', 0.06); tono(990, 990, 0.18, 'triangle', 0.06, 0.1); },
  error: () => { tono(220, 110, 0.32, 'sawtooth', 0.045); },
  revelar: () => tono(300, 900, 0.16, 'sine', 0.04),
  listo: () => { [523, 659, 784, 1047].forEach((f, i) => tono(f, f, 0.16, 'triangle', 0.05, i * 0.09)); },
  perder: () => { [392, 330, 262].forEach((f, i) => tono(f, f * 0.98, 0.26, 'triangle', 0.05, i * 0.18)); },
};
