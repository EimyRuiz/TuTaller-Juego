// ============================================================
//  fondo.js → fondo animado con canvas: rejilla holográfica azul y chispas que suben
//
//  Nitidez: el canvas se dibuja a la resolución real de la pantalla (devicePixelRatio, tope 2).
//  En modo LITE (celular/tablet): resolución con tope 1,5, menos partículas, sin resplandor
//  (shadowBlur es costoso) y máximo ~30 cuadros por segundo.
//  Con "reducir movimiento" activado en el equipo, el fondo se dibuja quieto.
//  Con la pestaña oculta no se dibuja nada (motor.js detiene el ciclo).
// ============================================================
import { LITE } from './config.js';

export function crearFondo(canvas) {
  const ctx = canvas.getContext('2d');
  const N = LITE ? 36 : 150;          // cantidad de partículas
  const parts = [];
  let w = 0, h = 0, desplaza = 0;
  let acumulado = 0;                   // milisegundos desde el último dibujo (para el tope de 30 FPS)
  let pendiente = true;                // hay que volver a dibujar aunque esté quieto (por ejemplo, al girar la pantalla)
  const QUIETO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CUADRO_MIN = LITE ? 1000 / 30 : 0;   // en LITE se dibuja como mucho 30 veces por segundo

  // ajusta el tamaño del canvas a la ventana
  function medir() {
    const dpr = Math.min(window.devicePixelRatio || 1, LITE ? 1.5 : 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);   // así dibujamos en "pixeles de la página"
    pendiente = true;
  }

  // da valores nuevos a una partícula (al inicio, en cualquier altura; después, desde abajo)
  function nueva(p, alInicio) {
    p.x = Math.random() * w;
    p.y = alInicio ? Math.random() * h : h + 10;
    p.r = 0.5 + Math.random() * 1.9;                 // tamaño
    p.v = 10 + Math.random() * 34;                   // velocidad hacia arriba (px por segundo)
    p.a = 0.25 + Math.random() * 0.6;                // transparencia
    p.rojo = Math.random() < 0.38;                   // rojas (taller) o azules (holograma)
    p.fase = Math.random() * Math.PI * 2;            // para el vaivén de lado a lado
  }

  medir();
  for (let i = 0; i < N; i++) { const p = {}; nueva(p, true); parts.push(p); }
  window.addEventListener('resize', medir);

  // rejilla en perspectiva (piso holográfico) en la parte de abajo
  function rejilla() {
    const horizonte = h * 0.64;
    const fx = w / 2;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(53,180,255,0.07)';
    ctx.beginPath();
    const lineasV = LITE ? 12 : 22;
    for (let i = -lineasV; i <= lineasV; i++) {        // líneas que salen del punto de fuga
      ctx.moveTo(fx + i * 8, horizonte);
      ctx.lineTo(fx + i * (w / lineasV) * 1.6, h);
    }
    const lineasH = LITE ? 7 : 12;
    for (let j = 0; j < lineasH; j++) {                 // líneas horizontales que "avanzan"
      const k = ((j + desplaza) % lineasH) / lineasH;
      const y = horizonte + (h - horizonte) * k * k;
      ctx.moveTo(0, y); ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  // se llama en cada cuadro desde motor.js
  return function dibujar(dt, enPausa) {
    if (enPausa) return;                               // en pausa el fondo se queda quieto
    // reducir movimiento: se dibuja una sola vez (y otra vez si cambia el tamaño)
    if (QUIETO) { if (!pendiente) return; pendiente = false; dt = 0; }
    // tope de FPS en LITE: se juntan los milisegundos y solo se dibuja cuando pasaron ~33 ms
    else if (CUADRO_MIN) {
      acumulado += dt;
      if (acumulado < CUADRO_MIN) return;
      dt = Math.min(acumulado, 100);
      acumulado = 0;
    }
    const s = dt / 1000;
    desplaza = (desplaza + s * 0.35) % 1000;
    ctx.clearRect(0, 0, w, h);
    rejilla();
    if (!LITE) ctx.shadowBlur = 8;                    // resplandor de cada chispa (solo calidad completa)
    for (const p of parts) {
      p.y -= p.v * s;
      p.fase += s * 1.3;
      if (p.y < -10) nueva(p, false);
      const x = p.x + Math.sin(p.fase) * 8;
      const color = p.rojo ? `rgba(255,70,80,${p.a})` : `rgba(90,195,255,${p.a})`;
      ctx.fillStyle = color;
      if (!LITE) ctx.shadowColor = color;
      ctx.beginPath();
      ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  };
}
