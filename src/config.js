// ============================================================
//  config.js → ajustes generales del juego (cámbialos aquí)
// ============================================================

// Enlace del botón "Volver a la página"
export const URL_PAGINA = 'https://eimyruiz.github.io/TuTaller/';

// ---------- Parámetros de la dirección ----------
//   ?full → calidad completa siempre      ?lite → modo ligero (para comparar)      ?fps → contador de FPS
const params = new URLSearchParams(location.search);

// ¿Es un equipo táctil SIN ratón? (celular o tableta)
//   pointer: coarse = se usa el dedo      hover: none = no hay puntero que "pase por encima"
export const ES_TACTIL = window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(hover: none)').matches;

// Modo ligero (LITE): menos partículas, brillos y resolución.
// En computador NUNCA se activa solo (no miramos núcleos ni memoria): siempre la mejor calidad.
export const LITE = !params.has('full') && (params.has('lite') || ES_TACTIL);

// Contador de FPS (solo para medir)
export const MOSTRAR_FPS = params.has('fps');

// ---------- Puntaje ----------
export const PUNTOS = {
  modulo: 100,        // elegir bien TCM o ECM
  diagnostico: 150,   // elegir bien la causa
  reparacion: 150,    // elegir bien la reparación
  pista: 30,          // lo que cuesta cada pista
  bonusMax: 30,       // bonus máximo por responder rápido (en cada paso)
  bonusSeg: 15,       // segundos que dura el bonus (después de eso vale 0)
};

export const VIDAS = 3;

// ---------- Rangos ----------
// Puntaje máximo posible ≈ 400 base + 4 bonus de 30 = 520.
// Maestro: casi sin errores y rápido. Técnico: buen trabajo. Aprendiz: hay que repasar.
export const RANGOS = [
  { nombre: 'Aprendiz', min: 0, estrellas: 1, frase: 'Vas por buen camino. Repasa la página y vuelve a intentarlo.' },
  { nombre: 'Técnico', min: 280, estrellas: 2, frase: 'Buen diagnóstico. Ya sabes seguir las pistas.' },
  { nombre: 'Maestro', min: 420, estrellas: 3, frase: '¡Diagnóstico de experto! Rápido y sin adivinar.' },
];

// Pasos que se ven arriba en la barra del juego
export const PASOS = ['Escáner', 'Módulo', 'Revisión', 'Diagnóstico', 'Reparación'];
