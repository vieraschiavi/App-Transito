// Guion del video de la landing: una escena por pantalla, con lo que narra Vera.
// La duración de cada escena la decide la voz grabada, no una estimación (ver scripts/video.mjs).
//
// Cada escena dice qué se oye (`voz`) y qué se ve (`pasos`, en orden):
//   { ir: '#/ruta' }            navega dentro de la app
//   { tocar: 'selector' }       toca un elemento
//   { escribir: ['sel', 'x'] }  tipea letra por letra
//   { bajar: 0.5 }              desplaza la pantalla (fracción del alto visible; negativo sube)
//   { esperar: 800 }            pausa en milisegundos
// El recorrido se hace sobre la demo 360°: personas y pólizas sintéticas, fotos de archivo.

export const GUION_VIDEO = Object.freeze([
  {
    id: 'portada',
    voz: 'Un choque te agarra de sorpresa. MV Tránsito te acompaña desde el primer minuto: qué hacer, qué fotos sacar y a quién llamar.',
    pasos: [{ esperar: 2600 }, { bajar: 0.45 }],
  },
  {
    id: 'vehiculo',
    voz: 'Entrás con tu cuenta de Gmail y cargás una sola vez tu auto y tu seguro: marca, modelo, año, matrícula y póliza. Quedan listos para cuando los necesites.',
    pasos: [{ tocar: '#btn-demo' }, { esperar: 2400 }, { ir: '#/vehiculos' }, { esperar: 2600 }, { bajar: 0.4 }],
  },
  {
    id: 'emergencia',
    voz: 'Lo urgente queda a un toque: el nueve once, la central de siniestros de tu seguro, la grúa, y un aviso con tu ubicación para quien vos elijas.',
    pasos: [{ ir: '#/inicio' }, { esperar: 2600 }, { ir: '#/sos' }, { esperar: 2600 }, { bajar: 0.6 }, { esperar: 2200 }, { bajar: 0.6 }],
  },
  {
    id: 'guia',
    voz: 'Si te chocan, tocás un botón y Vera te guía paso a paso, con voz: primero la seguridad de las personas, después las fotos y los datos del otro conductor.',
    pasos: [{ ir: '#/siniestro/leg_demo_estacionado' }, { esperar: 3600 }, { bajar: 0.5 }],
  },
  {
    id: 'evidencia',
    voz: 'Cada foto queda guardada con fecha, ubicación y una huella digital. Así armás un legajo que demuestra que nada se modificó.',
    pasos: [{ ir: '#/legajo/leg_demo_choque/evidencia' }, { esperar: 2200 }, { bajar: 0.75 }, { esperar: 1400 }, { tocar: '#vista button.foto' }],
  },
  {
    id: 'vera',
    voz: '¿Tenés dudas? Preguntale a Vera, por texto o hablando. Te responde con la normativa uruguaya y te muestra la fuente.',
    pasos: [{ ir: '#/vera/leg_demo_choque' }, { esperar: 1200 }, { escribir: ['#texto', '¿Cuánto tiempo tengo para reclamar?'] }, { tocar: '#btn-enviar' }, { esperar: 1800 }, { bajar: 0.6 }],
  },
  {
    id: 'plazos',
    voz: 'En cada legajo ves tus plazos con la fecha límite, y los pasás al calendario del teléfono para que no se te venza ninguno.',
    pasos: [{ ir: '#/legajo/leg_demo_pasajero/plazos' }, { esperar: 2200 }, { bajar: 0.5 }],
  },
  {
    id: 'profesionales',
    voz: 'Y cuando hace falta, con un toque le mandás el legajo completo al abogado, el doctor Mateo Pacheco, o al escribano Maximiliano Piñero, para un acta con fecha cierta.',
    pasos: [{ ir: '#/legajo/leg_demo_choque/profesional' }, { esperar: 3400 }, { ir: '#/profesionales' }, { esperar: 2200 }, { bajar: 0.6 }],
  },
  {
    id: 'casos',
    voz: 'Once tipos de caso resueltos de punta a punta: choque, moto, peatón, fuga, animal suelto y más. Cada uno con su legajo de ejemplo.',
    pasos: [{ ir: '#/legajos' }, { esperar: 1800 }, { bajar: 0.7 }, { esperar: 1600 }, { bajar: 0.7 }],
  },
  {
    id: 'cierre',
    voz: 'MV Tránsito: tu siniestro, bien documentado desde el primer minuto. Probá la demo, es gratis.',
    pasos: [{ ir: '#/inicio' }],
  },
]);
