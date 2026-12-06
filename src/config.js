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
// Los puntos de cada paso solo se ganan si se acierta A LA PRIMERA. Cada paso suma además
// un bonus de rapidez (hasta 30). Los errores cuestan vidas o puntos.
export const PUNTOS = {
  modulo: 100,        // elegir bien TCM o ECM
  diagnostico: 150,   // elegir bien la causa
  acciones: 120,      // reparación A: elegir las 2 acciones correctas
  orden: 80,          // reparación B: ordenar la secuencia de taller
  reto: 100,          // mini reto superado en el primer intento (en el reintento: retoSegundo)
  retoSegundo: 50,
  bonusMax: 30,       // bonus máximo por rapidez (en cada uno de los 5 pasos)
  bonusSeg: 20,       // segundos que dura el bonus, contados desde el PRIMER TOQUE del paso (después vale 0)
  pista: 50,          // lo que cuesta cada pista
  maxPistas: 2,       // pistas por partida
  errorOrden: 30,     // tocar un paso fuera de orden en la secuencia de taller
  trampa: 25,         // tocar un paso trampa en el mini reto "pasos en orden"
  fueraDeOrden: 10,   // tocar un paso correcto pero antes de tiempo en el mini reto
  piezaMal: 15,       // poner una pieza en el lugar equivocado
  derrame: 20,        // pasarse de la zona al llenar el ATF
};

export const VIDAS = 3;
// tiempo de cada intento del mini reto (empieza a correr con el primer toque, no al abrir la pantalla)
export const TIEMPOS_RETO = { llenar: 25, arrastrar: 25, orden: 30 };

// ---------- Rangos ----------
// Puntaje máximo: 100 + 150 + 120 + 80 + 100 = 550 de base + 5 bonus de 30 = 700.
// Como ahora el bonus se cuenta desde el primer toque (y hay más tiempo), es más fácil ganarlo:
// Maestro = 620 → hay que acertar TODO a la primera (módulo, diagnóstico, acciones, orden y mini reto
// en el primer intento). Queda margen para 1 pista (−50) o algunos errores pequeños del mini reto,
// pero NO para las 2 pistas: con 2 pistas el máximo es 600.
// Un solo error en el diagnóstico deja el máximo en 520: Técnico.
export const RANGOS = [
  { nombre: 'Aprendiz', min: 0, estrellas: 1, frase: 'Vas por buen camino. Repasa la página y vuelve a intentarlo.' },
  { nombre: 'Técnico', min: 380, estrellas: 2, frase: 'Buen diagnóstico. Ya sabes interpretar las lecturas.' },
  { nombre: 'Maestro', min: 620, estrellas: 3, frase: '¡Diagnóstico de experto! Todo a la primera y sin adivinar.' },
];

// Pasos que se ven arriba en la barra del juego
export const PASOS = ['Escáner', 'Módulo', 'Revisión', 'Diagnóstico', 'Reparación'];
