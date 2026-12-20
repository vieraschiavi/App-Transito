// Campaña de TikTok «Si chocás en Uruguay»: los videos que se arman solos con la app y la voz de Vera.
//
// Cada video sale de scripts/tiktok.mjs. La duración de cada escena la decide su narración, como en el video
// de la landing. Lo que dice Vera (`voz`) va con los números en palabras porque así los pronuncia bien; el
// subtítulo (`sub`) los escribe como se leen («911», «*288»). Las dos cosas tienen que decir lo mismo.
//
// Regla: nada legal que no esté en la base de Vera. `fuentes` nombra las respuestas de web/app/core/kb.js de
// donde sale lo que el video afirma, y un test lo controla. Si una norma cambia, cambia ahí y acá.
//
// En el gancho, lo que va entre llaves sale resaltado: 'a tu seguro en {5 días}'.
//
// Pasos dentro de la app (los mismos del video de la landing):
//   { ir: '#/ruta' } · { tocar: 'selector' } · { escribir: ['sel', 'texto'] } · { bajar: 0.5 } · { esperar: ms }

export const LINK = 'mv-transito.vercel.app';

export const VIDEOS = Object.freeze([
  {
    id: 'cinco-dias',
    titulo: 'Los 5 días que te pueden dejar sin cobrar',
    gancho: ['Chocaste y no avisaste', 'a tu seguro en {5 días}'],
    fuentes: ['aviso_seguro', 'reparar'],
    escenas: [
      {
        voz: 'Si chocaste y no le avisaste a tu seguro en cinco días, podés perder la indemnización.',
        sub: 'Si chocaste y no avisaste a tu seguro en 5 días, podés perder la indemnización.',
        pasos: [{ ir: '#/legajo/leg_demo_choque/plazos' }, { esperar: 1600 }, { bajar: 0.3 }],
      },
      {
        voz: 'La ley te pide avisar enseguida. Y hacer la denuncia dentro de los cinco días corridos, salvo que tu póliza te dé más plazo.',
        sub: 'La ley te pide avisar enseguida y hacer la denuncia en 5 días corridos, salvo que tu póliza te dé más plazo.',
        pasos: [{ esperar: 1400 }, { bajar: 0.35 }],
      },
      {
        voz: 'Después tenés quince días para entregar la documentación. Y no arregles el auto hasta que lo inspeccionen.',
        sub: 'Después, 15 días para entregar la documentación. Y no arregles el auto hasta que lo inspeccionen.',
        pasos: [{ ir: '#/legajo/leg_demo_choque/evidencia' }, { esperar: 1800 }, { bajar: 0.5 }],
      },
      {
        voz: 'No es un consejo de amigo. Es la ley de seguros, la diecinueve mil seiscientos setenta y ocho.',
        sub: 'No es un consejo de amigo: es la Ley 19.678, arts. 34, 36 y 48.',
        pasos: [{ ir: '#/vera/leg_demo_choque' }, { esperar: 700 }, { escribir: ['#texto', '¿Cuánto tengo para avisar al seguro?'] }, { tocar: '#btn-enviar' }, { esperar: 700 }, { bajar: -0.55 }],
      },
      {
        voz: 'MV Tránsito te calcula cada plazo de tu caso y te avisa antes de que se venza. La demo es gratis. Link en el perfil.',
        sub: 'MV Tránsito calcula cada plazo de tu caso y te avisa antes. Demo gratis: link en el perfil.',
        cierre: true,
        pasos: [{ esperar: 600 }, { bajar: 0.5 }],
      },
    ],
    publicar: {
      texto: '5 días. Eso tenés para hacer la denuncia a tu seguro después de un choque (salvo que tu póliza te dé más). Guardalo. #SiChocasEnUruguay',
      hashtags: ['#SiChocasEnUruguay', '#Uruguay', '#Montevideo', '#Seguros', '#AccidenteDeTransito', '#DatoUtil', '#AprendeEnTikTok'],
      fijado: 'Fuente: Ley 19.678 (contrato de seguro), arts. 34, 36 y 48. Es orientación general: tu caso lo ve un abogado. ¿Qué otro plazo querés que expliquemos?',
    },
  },
  {
    id: 'si-chocas-manana',
    titulo: 'Si chocás mañana, hacé esto',
    gancho: ['Si chocás mañana,', 'hacé esto {(guardalo)}'],
    fuentes: ['balizas', 'emergencia_heridos', 'mover_vehiculos', 'datos_tercero', 'testigos', 'no_firmar'],
    escenas: [
      {
        voz: 'Si chocás mañana, hacé esto. Guardá el video, porque en el momento no te vas a acordar.',
        sub: 'Si chocás mañana, hacé esto. Guardalo: en el momento no te vas a acordar.',
        pasos: [{ ir: '#/inicio' }, { esperar: 2200 }],
      },
      {
        voz: 'Uno. Balizas. A cincuenta metros en ruta, y a quince en ciudad.',
        sub: '1 · Balizas: a 50 m en ruta, a 15 m en ciudad.',
        pasos: [{ ir: '#/vera' }, { esperar: 300 }, { escribir: ['#texto', '¿dónde pongo las balizas?'] }, { tocar: '#btn-enviar' }, { esperar: 400 }, { bajar: -0.5 }],
      },
      {
        voz: 'Dos. Si hay heridos, nueve once. Y no muevas nada, salvo que haya peligro.',
        sub: '2 · ¿Heridos? 911. Y no muevas nada, salvo que haya peligro.',
        pasos: [{ ir: '#/sos' }, { esperar: 1600 }],
      },
      {
        voz: 'Tres. Antes de mover los autos, sacá fotos desde los cuatro lados.',
        sub: '3 · Antes de mover los autos, fotos desde los 4 lados.',
        pasos: [{ ir: '#/legajo/leg_demo_choque/evidencia' }, { esperar: 1200 }, { bajar: 0.6 }],
      },
      {
        voz: 'Cuatro. Pedí los datos del otro conductor y de su seguro. Y el teléfono de un testigo.',
        sub: '4 · Datos del otro conductor y de su seguro. Y el teléfono de un testigo.',
        pasos: [{ ir: '#/legajo/leg_demo_choque/partes' }, { esperar: 1400 }, { bajar: 0.4 }],
      },
      {
        voz: 'Y cinco. No firmes nada en la calle, ni reconozcas culpa.',
        sub: '5 · No firmes nada en la calle. Ni reconozcas culpa.',
        pasos: [{ ir: '#/vera' }, { esperar: 500 }, { escribir: ['#texto', 'el otro me pide que firme'] }, { tocar: '#btn-enviar' }, { esperar: 600 }, { bajar: -0.5 }],
      },
      {
        voz: 'En MV Tránsito, Vera te guía por voz en cada paso, y te arma el legajo. Probala gratis. Link en el perfil.',
        sub: 'Vera te guía por voz en cada paso y te arma el legajo. Probala gratis: link en el perfil.',
        cierre: true,
        pasos: [{ ir: '#/siniestro/leg_demo_estacionado' }, { esperar: 1400 }, { bajar: 0.4 }],
      },
    ],
    publicar: {
      texto: 'Los 5 pasos si chocás mañana. Mandáselo a quien maneja todos los días. #SiChocasEnUruguay',
      hashtags: ['#SiChocasEnUruguay', '#Uruguay', '#Manejo', '#AccidenteDeTransito', '#ConsejosUtiles', '#Montevideo', '#AprendeEnTikTok'],
      fijado: '¿Cuál de los 5 no sabías? Fuentes: Ley 18.191 (tránsito y seguridad vial), Reglamento Nacional de Circulación Vial y Ley 19.678. Orientación general, no reemplaza a un abogado.',
    },
  },
  {
    id: 'grua-288',
    titulo: 'La grúa gratis de las rutas con peaje',
    gancho: ['¿Te quedaste en la ruta?', 'Marcá {*288}'],
    fuentes: ['auxilio_ruta'],
    escenas: [
      {
        voz: 'Si se te rompe el auto en una ruta nacional con peaje, marcá asterisco dos ocho ocho desde el celular.',
        sub: '¿Se te rompió el auto en una ruta nacional con peaje? Marcá *288 desde el celular.',
        pasos: [{ ir: '#/vera' }, { esperar: 700 }, { escribir: ['#texto', 'necesito una grúa, estoy en la ruta'] }, { tocar: '#btn-enviar' }, { esperar: 600 }, { bajar: -0.5 }],
      },
      {
        voz: 'Es el auxilio mecánico gratuito para autos, de la Corporación Vial del Uruguay.',
        sub: 'Es el auxilio mecánico gratuito para autos de la Corporación Vial del Uruguay.',
        pasos: [{ esperar: 1200 }, { bajar: 0.35 }],
      },
      {
        voz: 'Y si además chocaste, la grúa de tu seguro y su central de siniestros te quedan a un toque.',
        sub: 'Y si además chocaste, la grúa de tu seguro y su central de siniestros, a un toque.',
        pasos: [{ ir: '#/sos' }, { esperar: 1600 }, { bajar: 0.45 }],
      },
      {
        voz: 'Guardá este dato, y mandáselo a quien maneja en ruta. MV Tránsito. Link en el perfil.',
        sub: 'Guardá el dato y mandáselo a quien maneja en ruta. MV Tránsito: link en el perfil.',
        cierre: true,
        pasos: [{ ir: '#/directorio' }, { esperar: 1400 }],
      },
    ],
    publicar: {
      texto: '*288: auxilio mecánico gratuito para autos en rutas nacionales con peaje. El dato que querés tener antes de salir a la ruta. #SiChocasEnUruguay',
      hashtags: ['#SiChocasEnUruguay', '#Uruguay', '#Rutas', '#Verano', '#DatoUtil', '#Viajes', '#AprendeEnTikTok'],
      fijado: 'Fuente: Corporación Vial del Uruguay (auxilio mecánico). Si tu póliza tiene auxilio, el número es el de tu seguro: está en la app.',
    },
  },
]);
