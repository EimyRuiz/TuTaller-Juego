// ============================================================
//  casos.js → los 6 casos del juego (3 del TCM y 3 del ECM)
//
//  Los códigos son los mismos de la página TuTaller (panel "Cómo se daña").
//  Son de REFERENCIA EDUCATIVA: pueden variar según el modelo y el año.
//  Las palabras entre **dobles asteriscos** salen en negrilla (las mismas palabras clave de la página).
//
//  Cada caso tiene:
//    codigo, modulo ('TCM' o 'ECM'), significado
//    porQueModulo   → la frase que se muestra si el jugador elige el módulo equivocado
//    estado         → bateria, fusibles, aceite, cableado: { valor: 'ok' | 'falla', detalle }
//    causas         → opciones de diagnóstico: { texto, correcta?, porque }
//    reparaciones   → opciones de reparación:  { texto, correcta?, porque }
//    reto           → mini reto de reparación: tipo 'llenar' | 'orden' | 'arrastrar'
//    explicacion    → texto final educativo
//    pistas         → pistas cortas (cada una cuesta puntos)
// ============================================================

// textos que se repiten (para no escribirlos varias veces)
const BAT_OK = { valor: 'ok', detalle: 'Batería en **12,6 V** con el motor apagado y **14,2 V** encendido. Normal.' };
const FUS_OK = { valor: 'ok', detalle: 'Los **fusibles** del motor y de la caja están completos y bien puestos.' };
const ACE_OK = { valor: 'ok', detalle: 'Nivel y color del aceite normales. Sin fugas.' };
const CAB_OK = { valor: 'ok', detalle: 'Conectores limpios y firmes. La **red CAN** no reporta errores. **Masas** bien apretadas.' };

export const CASOS = [
  // ---------------------------------------------------------- TCM 1
  {
    codigo: 'P17F900',
    modulo: 'TCM',
    significado: 'Bloqueo de estacionamiento (posición P): falla mecánica',
    porQueModulo: 'El bloqueo de estacionamiento es una parte de la caja automática, y la caja la controla el TCM.',
    estado: {
      bateria: BAT_OK,
      fusibles: FUS_OK,
      // REVISAR: confirmar que en este modelo el bloqueo lo mueve aceite a presión
      aceite: { valor: 'falla', detalle: 'Nivel de **ATF** BAJO y aceite oscuro: no alcanza la **presión de aceite** para mover el bloqueo.' },
      cableado: CAB_OK,
    },
    causas: [
      // REVISAR: número del solenoide del bloqueo (N486) según el manual de esta caja
      { texto: 'Baja **presión de aceite** por nivel bajo de ATF: el **solenoide** N486 no logra mover el bloqueo', correcta: true,
        porque: 'Con poco aceite no hay presión, y sin presión el **solenoide** no puede accionar el bloqueo.' },
      { texto: 'La batería está descargada', porque: 'La batería marca 12,6 V: está bien.' },
      { texto: 'Un fusible del motor está quemado', porque: 'Los fusibles están bien, y este código es de la caja, no del motor.' },
      { texto: 'La **red CAN** está cortada', porque: 'Si la red CAN fallara saldría un código **U** (comunicación), no un código P de falla mecánica.' },
    ],
    reparaciones: [
      { texto: 'Completar el **ATF** correcto, medir la **presión de aceite** y probar el **solenoide** N486 y la **mecatrónica**', correcta: true,
        porque: 'Se empieza por lo más simple (el aceite) y se comprueba cada pieza antes de cambiar algo.' },
      { texto: 'Cambiar la caja completa de una vez', porque: 'Es lo más caro y no se ha comprobado nada. Primero se revisan el aceite y la presión.' },
      { texto: 'Reprogramar el ECM', porque: 'El ECM es el computador del motor; esta falla es de la caja.' },
      { texto: 'Cambiar la batería', porque: 'La batería está en buen estado.' },
    ],
    reto: { tipo: 'llenar', titulo: 'Completa el nivel de ATF', ayuda: 'Mantén presionado el botón (o la tecla Enter) hasta llenar el nivel.', etiqueta: 'Nivel de ATF' },
    explicacion: 'El código **P17F900** dice que el bloqueo de estacionamiento (la posición P) no funcionó bien. Ese bloqueo se mueve con aceite a presión que controla un **solenoide**. Con el ATF bajo o sucio no hay suficiente **presión de aceite**. Por eso primero se completa y se revisa el aceite, luego se mide la presión y al final se prueban el **solenoide** N486 y la **mecatrónica**.',
    pistas: [
      'Es un código **P** de la caja: habla de una pieza que se mueve, no de comunicación.',
      'En la caja automática casi todo se mueve con **presión de aceite**. Revisa ese indicador.',
      'El bloqueo lo acciona un **solenoide**: sin presión no puede moverlo.',
    ],
  },

  // ---------------------------------------------------------- TCM 2
  {
    codigo: 'P0218',
    modulo: 'TCM',
    significado: 'Aceite de la caja demasiado caliente (sobretemperatura)',
    porQueModulo: 'P0218 habla de la temperatura del aceite de la caja (ATF), y eso lo vigila el TCM.',
    estado: {
      bateria: BAT_OK,
      fusibles: FUS_OK,
      // REVISAR: temperaturas tomadas de la página (normal 80–104 °C, daño cerca de 116 °C)
      aceite: { valor: 'falla', detalle: '**ATF** a **121 °C** y con olor a quemado. Lo normal es 80–104 °C; el daño empieza cerca de 116 °C.' },
      cableado: CAB_OK,
    },
    causas: [
      { texto: 'Aceite **ATF** degradado y **enfriador** de la caja tapado', correcta: true,
        porque: 'El aceite viejo protege menos, y si el **enfriador** está tapado el calor no sale.' },
      { texto: 'El sensor de oxígeno del motor está dañado', porque: 'Ese sensor es del motor (ECM) y no mide el aceite de la caja.' },
      { texto: 'Un fusible de la caja está quemado', porque: 'Los fusibles están bien. Con un fusible quemado la caja ni siquiera respondería.' },
      { texto: 'Un cable de la **red CAN** está suelto', porque: 'La red CAN está bien, y el código no es de comunicación (U) sino de temperatura (P).' },
    ],
    reparaciones: [
      { texto: 'Cambiar el aceite **ATF** y su filtro, y limpiar o cambiar el **enfriador**', correcta: true,
        porque: 'Así el aceite vuelve a proteger y el calor puede salir.' },
      { texto: 'Echar más aceite encima del viejo', porque: 'El aceite viejo sigue quemado: hay que cambiarlo completo.' },
      { texto: 'Desconectar el sensor de temperatura para que no marque', porque: 'Así solo escondes la falla, y la caja se puede dañar.' },
      { texto: 'Cambiar la batería', porque: 'La batería está bien; el problema es el calor del aceite.' },
    ],
    reto: {
      tipo: 'orden', titulo: 'Cambio de ATF: pasos en orden', ayuda: 'Haz clic en los pasos en el orden correcto.',
      pasos: ['Drenar el **ATF** viejo', 'Cambiar el filtro', 'Limpiar el **enfriador**', 'Llenar con ATF nuevo y medir en caliente'],
    },
    explicacion: 'El código **P0218** avisa que el aceite de la caja (**ATF**) está demasiado caliente. Lo normal es entre 80 y 104 °C. Si pasa de unos 116 °C, el aceite se degrada y la caja se daña. Las causas más comunes son el aceite viejo y el **enfriador** tapado. La reparación es cambiar el ATF y su filtro, y limpiar o cambiar el enfriador.',
    pistas: [
      'El código **P0218** habla de **temperatura**.',
      'Revisa el **aceite**: lo normal es entre 80 y 104 °C.',
      'El calor del aceite lo saca el **enfriador**. Si está tapado, el aceite se recalienta y se degrada.',
    ],
  },

  // ---------------------------------------------------------- TCM 3
  {
    codigo: 'U0101',
    modulo: 'TCM',
    significado: 'Se perdió la comunicación con el TCM',
    porQueModulo: 'U0101 dice que el TCM dejó de comunicarse: el módulo que "no contesta" es el de la caja.',
    estado: {
      bateria: BAT_OK,
      fusibles: { valor: 'ok', detalle: 'El **fusible** del TCM está bien: el módulo sí recibe corriente.' },
      aceite: ACE_OK,
      cableado: { valor: 'falla', detalle: '**Conector** del TCM **sulfatado** (verde) y un cable de la **red CAN** pelado.' },
    },
    causas: [
      { texto: 'La **red CAN** está dañada o el **conector** está sulfatado: el TCM no puede "hablar" con los otros módulos', correcta: true,
        porque: 'Los módulos se comunican por la **red CAN**. Si el cable o el conector fallan, el mensaje no llega.' },
      { texto: 'El aceite de la caja está caliente', porque: 'El aceite está bien, y eso daría un código P, no U.' },
      { texto: 'Un **solenoide** de cambios está trabado', porque: 'Un solenoide daría un código P. Los códigos U son de comunicación.' },
      { texto: 'La batería está descargada', porque: 'Con **voltaje** bajo también se pierde comunicación, pero aquí la batería marca 12,6 V.' },
    ],
    reparaciones: [
      { texto: 'Limpiar o cambiar el **conector** y reparar el cable de la **red CAN**', correcta: true,
        porque: 'Así se recupera el "camino" por donde viajan los mensajes.' },
      { texto: 'Poner un TCM nuevo de una vez', porque: 'Si el cable sigue dañado, el TCM nuevo tampoco se va a comunicar.' },
      { texto: 'Cambiar el aceite de la caja', porque: 'El aceite está bien; la falla es de comunicación.' },
      { texto: 'Borrar el código y entregar el carro', porque: 'El código vuelve a salir: la falla sigue ahí.' },
    ],
    reto: { tipo: 'arrastrar', pieza: 'conector', titulo: 'Conecta el conector nuevo al TCM', ayuda: 'Arrastra el conector hasta el módulo (o haz clic en el conector y luego en el módulo).', destino: 'TCM' },
    explicacion: 'El código **U0101** significa que los otros módulos dejaron de "escuchar" al TCM. Los códigos que empiezan con **U** son de comunicación. Los módulos se hablan por la **red CAN**, así que hay que revisar el cableado y los **conectores**: un conector **sulfatado** o un cable pelado cortan la señal. Cambiar el módulo sin reparar el cable no soluciona nada.',
    pistas: [
      'Los códigos que empiezan con **U** son de comunicación entre módulos.',
      'Los módulos se hablan por la **red CAN**.',
      'Revisa el **cableado**: un **conector** sulfatado corta la señal.',
    ],
  },

  // ---------------------------------------------------------- ECM 1
  {
    codigo: 'P0601',
    modulo: 'ECM',
    significado: 'Error de memoria interna del módulo (suma de verificación)',
    porQueModulo: 'P0601 es un error de la memoria interna del ECM, el computador del motor.',
    estado: {
      // REVISAR: valores de voltaje de ejemplo
      bateria: { valor: 'falla', detalle: 'Batería en **11,4 V**, con caídas a 9 V al arrancar: **voltaje** inestable.' },
      fusibles: FUS_OK,
      aceite: ACE_OK,
      cableado: CAB_OK,
    },
    causas: [
      { texto: 'El **voltaje** inestable de la batería dañó los datos de la memoria del ECM', correcta: true,
        porque: 'Los picos y caídas de **voltaje** pueden corromper la memoria del módulo.' },
      { texto: 'El aceite de la caja está sucio', porque: 'Eso es de la caja (TCM), no de la memoria del ECM.' },
      { texto: 'Un fusible de la caja está quemado', porque: 'Los fusibles están bien.' },
      { texto: 'El conector del TCM está sulfatado', porque: 'El cableado está bien, y el TCM no tiene que ver con esta falla.' },
    ],
    reparaciones: [
      { texto: 'Revisar y cargar o cambiar la batería, revisar las **masas** y luego **reprogramar** el ECM (cambiarlo solo si la falla sigue)', correcta: true,
        porque: 'Primero se arregla la alimentación. Si no, el módulo se vuelve a dañar.' },
      { texto: 'Cambiar el ECM sin revisar nada', porque: 'Si el voltaje sigue mal, el ECM nuevo también se daña.' },
      { texto: 'Cambiar el aceite ATF', porque: 'El ATF es de la caja; esta falla es del motor.' },
      { texto: 'Desconectar la batería y listo', porque: 'Puede borrar el código un rato, pero la memoria sigue dañada.' },
    ],
    reto: {
      tipo: 'orden', titulo: 'Reparación del ECM: pasos en orden', ayuda: 'Haz clic en los pasos en el orden correcto.',
      pasos: ['Medir el **voltaje** de la batería', 'Cargar o cambiar la batería', 'Revisar las **masas**', '**Reprogramar** el ECM'],
    },
    explicacion: 'El código **P0601** indica un error en la memoria interna del ECM (la "suma de verificación" no coincide). Una causa común son los picos o caídas de **voltaje**, o una programación mal hecha. Antes de cambiar el módulo hay que revisar la batería y las **masas**. Después se puede **reprogramar** el ECM, y solo si la falla sigue se reemplaza.',
    pistas: [
      'P0601 habla de la **memoria** del ECM.',
      'Los módulos necesitan **voltaje** estable: un pico puede dañar sus datos.',
      'Mira la **batería** antes de pensar en cambiar el módulo.',
    ],
  },

  // ---------------------------------------------------------- ECM 2
  {
    codigo: 'P0606',
    modulo: 'ECM',
    significado: 'Falla del procesador del módulo',
    porQueModulo: 'P0606 habla del procesador del ECM, el computador que maneja el motor.',
    estado: {
      bateria: BAT_OK,
      fusibles: { valor: 'falla', detalle: 'El **fusible** del ECM está flojo y con una punta quemada: la alimentación se corta a ratos.' },
      aceite: ACE_OK,
      cableado: CAB_OK,
    },
    causas: [
      { texto: 'Alimentación intermitente por un **fusible** flojo o quemado: el procesador se reinicia', correcta: true,
        porque: 'Si la corriente se corta a ratos, el procesador se reinicia y marca falla.' },
      { texto: 'El procesador vino dañado de fábrica', porque: 'Podría pasar, pero primero se revisa la alimentación, y el fusible está mal.' },
      { texto: 'El aceite de la caja está caliente', porque: 'Eso daría un código de la caja (TCM).' },
      { texto: 'La batería está descargada', porque: 'La batería marca bien: 12,6 V.' },
    ],
    reparaciones: [
      { texto: 'Cambiar el **fusible**, revisar la alimentación y las **masas**, y solo después decidir si se cambia el ECM', correcta: true,
        porque: 'Primero se revisa lo más barato y simple: fusibles, alimentación y masas.' },
      { texto: 'Cambiar el ECM de una vez', porque: 'Primero se revisa lo más barato: fusibles, alimentación y masas.' },
      { texto: 'Poner un fusible de más amperaje', porque: '¡Peligroso! El fusible protege el circuito; uno más grande puede quemar el cableado.' },
      { texto: 'Reprogramar la caja', porque: 'La caja no tiene que ver con esta falla.' },
    ],
    reto: { tipo: 'arrastrar', pieza: 'fusible', titulo: 'Pon el fusible nuevo en su lugar', ayuda: 'Arrastra el fusible hasta el espacio vacío del ECM (o haz clic en el fusible y luego en el espacio).', destino: 'ECM 15A' },
    explicacion: 'El código **P0606** indica una falla del procesador del ECM. Muchas veces el procesador no está dañado: se reinicia porque le llega corriente a ratos. Por eso primero se revisan los **fusibles**, la alimentación y las **masas**. Nunca se pone un fusible de más amperaje. Solo si todo está bien y la falla sigue, se cambia o se reprograma el módulo.',
    pistas: [
      'P0606 habla del **procesador** del ECM.',
      'Un procesador sin alimentación estable se reinicia y marca falla.',
      'Revisa los **fusibles** antes de cambiar el módulo.',
    ],
  },

  // ---------------------------------------------------------- ECM 3
  {
    codigo: 'U0100',
    modulo: 'ECM',
    significado: 'Se perdió la comunicación con el ECM',
    porQueModulo: 'U0100 dice que el ECM dejó de comunicarse: el módulo que "no contesta" es el del motor.',
    estado: {
      bateria: BAT_OK,
      fusibles: { valor: 'ok', detalle: 'Los **fusibles** del ECM están bien: el módulo recibe corriente.' },
      aceite: ACE_OK,
      cableado: { valor: 'falla', detalle: 'Cable de la **red CAN** del ECM roto cerca del **conector**.' },
    },
    causas: [
      { texto: 'La **red CAN** del ECM está rota: los otros módulos no lo escuchan', correcta: true,
        porque: 'Si el cable de la **red CAN** se rompe, el ECM queda "aislado".' },
      { texto: 'El aceite del motor está bajo', porque: 'Eso daría otra alerta, no un código U.' },
      { texto: 'La memoria del ECM está dañada', porque: 'Eso sería P0601. Los códigos U son de comunicación.' },
      { texto: 'Un **solenoide** de la caja está trabado', porque: 'Eso es de la caja y daría un código P.' },
    ],
    reparaciones: [
      { texto: 'Reparar el cable de la **red CAN**, limpiar los **conectores** y revisar los **fusibles** del módulo', correcta: true,
        porque: 'Así el ECM vuelve a comunicarse con los demás módulos.' },
      { texto: 'Cambiar el ECM', porque: 'Con el cable roto, un ECM nuevo tampoco se va a comunicar.' },
      { texto: 'Cambiar el aceite del motor', porque: 'El aceite no tiene que ver con la comunicación.' },
      { texto: 'Borrar los códigos y entregar el carro', porque: 'La falla sigue, y el carro puede no arrancar.' },
    ],
    reto: { tipo: 'arrastrar', pieza: 'conector', titulo: 'Reconecta la red CAN al ECM', ayuda: 'Arrastra el conector hasta el módulo (o haz clic en el conector y luego en el módulo).', destino: 'ECM' },
    explicacion: 'El código **U0100** significa que los otros módulos perdieron la comunicación con el ECM. Las causas comunes son una batería débil, un **fusible** o la **red CAN**. Aquí la batería y los fusibles estaban bien, y el cable de la red CAN estaba roto. Se repara el cable, se limpian los **conectores** y se comprueba de nuevo.',
    pistas: [
      'Los códigos **U** son de comunicación.',
      'Batería y **fusibles** también pueden cortar la comunicación: revisa los cuatro indicadores.',
      'Si la corriente está bien, el problema está en el **cableado** de la **red CAN**.',
    ],
  },
];

// nombres e información de los 4 indicadores de la revisión
export const INDICADORES = [
  { id: 'bateria', nombre: 'Batería' },
  { id: 'fusibles', nombre: 'Fusibles' },
  { id: 'aceite', nombre: 'Aceite' },
  { id: 'cableado', nombre: 'Cableado' },
];

// información corta de cada módulo (pantalla "¿Qué módulo?")
export const MODULOS = {
  TCM: { nombre: 'TCM', full: 'Módulo de la caja automática', texto: 'Decide los cambios y controla la **presión de aceite** con los **solenoides**.' },
  ECM: { nombre: 'ECM', full: 'Módulo del motor', texto: 'Controla la inyección y el encendido. Necesita **voltaje** estable y buenas **masas**.' },
};
