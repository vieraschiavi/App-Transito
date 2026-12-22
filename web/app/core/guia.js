// La guía "Tuve un siniestro": los pasos que Vera recorre con la persona en la calle, y la ruta de
// atención completa de cada tipo de caso (lo que se muestra en el simulador 360°).
// Los textos legales de cada paso salen de la base de conocimiento (kb.js): acá solo va el recorrido.

// `dice` es lo que Vera muestra; `voz` lo que dice. El audio se graba con id `paso_<id>`.
export const PASOS = Object.freeze([
  {
    id: 'heridos', titulo: '¿Hay personas heridas?', kb: 'emergencia_heridos',
    dice: 'Antes que nada: **¿hay alguien herido?** Vos, tus acompañantes o cualquier otra persona.',
    voz: 'Antes que nada: ¿hay alguien herido? Vos, tus acompañantes o cualquier otra persona.',
  },
  {
    id: 'seguridad', titulo: 'Asegurá el lugar', kb: 'balizas',
    dice: 'Prendé las **luces de emergencia** y poné las **balizas**: a 50 metros en ruta, a 15 en ciudad. Esperá fuera de la calzada.',
    voz: 'Ahora asegurá el lugar. Prendé las luces de emergencia y poné las balizas: a cincuenta metros en ruta, a quince en ciudad. Y esperá fuera de la calzada.',
  },
  {
    id: 'tipo', titulo: '¿Qué pasó?', kb: null,
    dice: 'Contame **qué tipo de siniestro** fue. Con eso te pido solo lo que hace falta.',
    voz: 'Contame qué tipo de siniestro fue. Con eso te pido solo lo que hace falta.',
  },
  {
    id: 'lugar', titulo: 'Dónde y cuándo', kb: null,
    dice: 'Anoto **el lugar y la hora**. Puedo tomar tu ubicación ahora, y vos agregás la calle y la esquina.',
    voz: 'Anoto el lugar y la hora. Puedo tomar tu ubicación ahora, y vos agregás la calle y la esquina.',
  },
  {
    id: 'fotos', titulo: 'Fotos', kb: 'fotos',
    dice: '**Fotos antes de mover nada** (si no hay heridos y son solo daños, después despejás). Te marco cuáles sacar; cada una queda con fecha y sello, y con la ubicación si la sacás con la cámara.',
    voz: 'Ahora las fotos, antes de mover nada. Te marco cuáles sacar. Cada una queda guardada con la fecha y un sello de integridad.',
  },
  {
    id: 'tercero', titulo: 'Datos del otro', kb: 'datos_tercero',
    dice: 'Tomá los **datos del otro conductor y de su seguro**. Si no te los quiere dar, fotografiá la matrícula y esperá a la Policía.',
    voz: 'Tomá los datos del otro conductor y de su seguro. Si no te los quiere dar, sacale foto a la matrícula y esperá a la policía.',
    omitirEn: ['objeto', 'animal', 'estacionado', 'fuga'],
  },
  {
    id: 'testigos', titulo: 'Testigos', kb: 'testigos',
    dice: '¿**Alguien vio** lo que pasó? Pedile nombre y teléfono antes de que se vaya. Fijate también si hay cámaras cerca.',
    voz: '¿Alguien vio lo que pasó? Pedile nombre y teléfono antes de que se vaya. Y fijate si hay cámaras cerca.',
  },
  {
    id: 'policia', titulo: 'Policía', kb: 'policia_denuncia',
    dice: '¿**Intervino la Policía**? Si vino, anotá la seccional y el número de novedad. Si no vino, hay que hacer la denuncia en la seccional.',
    voz: '¿Intervino la policía? Si vino, anotá la seccional y el número de novedad. Si no vino, hay que hacer la denuncia en la seccional cuanto antes.',
  },
  {
    id: 'relato', titulo: 'Tu relato', kb: 'culpa',
    dice: 'Contá **qué pasó, con tus palabras**: de dónde venías, a qué velocidad, qué viste. Solo hechos, sin opinar sobre la culpa.',
    voz: 'Contá qué pasó, con tus palabras: de dónde venías, qué viste, cómo fue el golpe. Solo los hechos, sin opinar sobre la culpa.',
  },
  {
    id: 'cuidado', titulo: 'Antes de irte', kb: 'no_firmar',
    dice: '**No firmes nada ni reconozcas culpa** en la calle. Y avisá a tu aseguradora hoy: tenés 5 días corridos para la denuncia formal.',
    voz: 'Antes de irte, dos cosas. No firmes nada ni reconozcas culpa en la calle. Y avisá a tu aseguradora hoy mismo: tenés cinco días corridos para la denuncia formal.',
  },
  {
    id: 'cierre', titulo: 'Legajo armado', kb: null,
    dice: 'Listo. **Tu legajo quedó armado** con todo lo que juntamos. Ahora podés sellarlo, enviárselo al abogado o pedirle un acta al escribano.',
    voz: 'Listo. Tu legajo quedó armado con todo lo que juntamos. Ahora podés sellarlo, enviárselo al abogado o pedirle un acta al escribano.',
  },
]);

export const PASO_POR_ID = Object.freeze(Object.fromEntries(PASOS.map((p) => [p.id, p])));

// Respuestas de Vera dentro de un paso. Audio: `paso_<id>`.
export const REPLICAS = Object.freeze({
  heridos_si: {
    dice: '**Llamá al 911 ahora.** No muevas a los heridos ni los vehículos. Yo te espero: cuando estén atendidos, seguimos.',
    voz: 'Llamá al nueve once ahora. No muevas a los heridos ni los vehículos. Yo te espero: cuando estén atendidos, seguimos.',
  },
  heridos_no: {
    dice: 'Mejor así. Igual, si más tarde aparece un dolor, hacete ver hoy: hay lesiones que se notan a las horas.',
    voz: 'Mejor así. Igual, si más tarde aparece algún dolor, hacete ver hoy: hay lesiones que se notan a las horas.',
  },
  fotos_listas: {
    dice: 'Muy bien. Con esas fotos el caso ya tiene de dónde agarrarse.',
    voz: 'Muy bien. Con esas fotos, el caso ya tiene de dónde agarrarse.',
  },
  policia_no: {
    dice: 'Entonces anotá esto: hacé la **denuncia en la seccional** de la zona cuanto antes y cargá acá el número de novedad.',
    voz: 'Entonces anotá esto: hacé la denuncia en la seccional de la zona cuanto antes, y después cargá acá el número de novedad.',
  },
});

/** Pasos que aplican a un tipo de siniestro, en orden. */
export function pasosPara(tipo) {
  return PASOS.filter((p) => !p.omitirEn?.includes(tipo));
}

// Fotos que se piden primero según el tipo (ids de CATEGORIAS_FOTO).
export const FOTOS_POR_TIPO = Object.freeze({
  choque: ['panoramica', 'posicion', 'danos_propios', 'danos_tercero', 'matricula_tercero', 'documentos_tercero', 'seguro_tercero', 'entorno'],
  moto: ['panoramica', 'posicion', 'danos_propios', 'danos_tercero', 'matricula_tercero', 'seguro_tercero', 'lesiones', 'entorno'],
  peaton: ['panoramica', 'posicion', 'danos_propios', 'entorno', 'lesiones', 'otros'],
  ciclista: ['panoramica', 'posicion', 'danos_propios', 'danos_tercero', 'entorno', 'lesiones'],
  cadena: ['panoramica', 'posicion', 'danos_propios', 'danos_tercero', 'matricula_tercero', 'seguro_tercero', 'entorno'],
  estacionado: ['panoramica', 'posicion', 'danos_propios', 'entorno', 'otros'],
  fuga: ['panoramica', 'danos_propios', 'entorno', 'otros'],
  sin_seguro: ['panoramica', 'posicion', 'danos_propios', 'danos_tercero', 'matricula_tercero', 'documentos_tercero', 'entorno'],
  pasajero: ['panoramica', 'matricula_tercero', 'lesiones', 'otros'],
  animal: ['panoramica', 'danos_propios', 'entorno', 'otros'],
  objeto: ['panoramica', 'danos_propios', 'entorno', 'otros'],
});

// Ruta de atención de punta a punta por tipo de caso. Es lo que muestra el simulador 360°:
// qué se hace en el lugar, a quién se reclama, qué prueba pesa más y cuándo entra cada profesional.
// `kb` lista las entradas de la base que respaldan cada afirmación legal.
export const RUTAS = Object.freeze({
  choque: {
    enElLugar: ['Balizas y 911 si hay heridos', 'Fotos de la posición antes de mover', 'Datos y seguro del otro conductor', 'Testigos y cámaras', 'Nada de firmas ni de reconocer culpa'],
    reclamo: 'Lesiones: SOA del vehículo responsable. Daños del auto: contra el responsable (y su seguro de responsabilidad civil) o por tu propio seguro.',
    pruebaClave: 'Posición final de los vehículos, puntos de impacto y señalización del cruce.',
    abogado: 'Si hay lesionados, si se discute la responsabilidad o si la aseguradora rechaza u ofrece.',
    escribano: 'Acta del estado del vehículo antes de repararlo, si los daños están discutidos.',
    kb: ['primeros_pasos', 'mover_vehiculos', 'soa_que_es', 'danos_materiales', 'aviso_seguro'],
  },
  moto: {
    enElLugar: ['No sacarse el casco si duele cuello o cabeza', '911', 'Fotos de casco, ropa y moto como quedaron', 'Datos y seguro del otro vehículo'],
    reclamo: 'Tus lesiones: SOA del otro vehículo, con acción directa contra su aseguradora. Si estabas trabajando, también puede corresponder la cobertura laboral.',
    pruebaClave: 'Constancia médica del mismo día y el casco y la ropa sin reparar.',
    abogado: 'Casi siempre: en moto suele haber lesiones y el reclamo por SOA tiene 2 años.',
    escribano: 'Acta del estado de la moto y del equipo de protección.',
    kb: ['moto', 'soa_reclamo', 'atencion_medica', 'plazos'],
  },
  peaton: {
    enElLugar: ['911 de inmediato', 'No mover a la persona ni el vehículo', 'Quedarse en el lugar', 'Espirometría (obligatoria con víctimas)'],
    reclamo: 'El peatón es un tercero: reclama al SOA del vehículo. Si el vehículo se fue o no tenía seguro, cobertura especial con aseguradora asignada por UNASEV.',
    pruebaClave: 'Lugar exacto del impacto respecto de la senda peatonal, semáforos e iluminación.',
    abogado: 'Siempre. Puede haber investigación penal: no se declara sin abogado.',
    escribano: 'Acta del lugar (señalización, visibilidad) si puede cambiar.',
    kb: ['peaton_ciclista', 'emergencia_heridos', 'penal', 'soa_reclamo'],
  },
  ciclista: {
    enElLugar: ['911 si hay lesiones', 'Fotos de la bicicleta y del vehículo', 'Datos y seguro del vehículo', 'Testigos'],
    reclamo: 'Lesiones del ciclista: SOA del vehículo. Daños de la bicicleta: contra el responsable.',
    pruebaClave: 'Posición de la bicicleta, luces y elementos reflectivos, ciclovía o carril.',
    abogado: 'Si hay lesiones o se discute quién invadió el carril.',
    escribano: 'Acta de los daños de la bicicleta y del equipo.',
    kb: ['peaton_ciclista', 'soa_reclamo', 'atencion_medica'],
  },
  cadena: {
    enElLugar: ['Balizas bien atrás', 'Fotos de todos los vehículos en fila', 'Datos y seguro de cada conductor', 'Anotar el orden de los golpes'],
    reclamo: 'Depende del orden de los impactos: puede haber más de un responsable y más de una aseguradora.',
    pruebaClave: 'Cuántos golpes hubo y en qué orden; daños adelante y atrás de cada vehículo.',
    abogado: 'Sí: con varias aseguradoras discutiendo entre sí, no conviene firmar con ninguna antes.',
    escribano: 'Acta de los daños delanteros y traseros antes de reparar.',
    kb: ['cadena', 'datos_tercero', 'no_firmar', 'danos_materiales'],
  },
  estacionado: {
    enElLugar: ['No mover el auto', 'Fotos de daños y de la calle', 'Restos de pintura o plásticos', 'Vecinos, porteros y cámaras'],
    reclamo: 'Si se identifica al responsable, contra él. Si no, solo tu propio seguro según tu cobertura.',
    pruebaClave: 'Filmaciones de cámaras cercanas: hay que pedirlas rápido, porque se borran.',
    abogado: 'Si aparece el responsable y no quiere hacerse cargo.',
    escribano: 'Acta sobre una filmación guardada en el equipo de un tercero.',
    kb: ['estacionado', 'testigos', 'aviso_seguro'],
  },
  fuga: {
    enElLugar: ['911 con todos los datos del vehículo que recuerdes', 'Fotos de tus daños y del lugar', 'Testigos y cámaras', 'Denuncia policial'],
    reclamo: 'Lesiones: cobertura especial, con la aseguradora que asigne UNASEV. Daños materiales: tu propio seguro, salvo que se identifique al responsable.',
    pruebaClave: 'Cualquier dato del vehículo (color, modelo, parte de la matrícula, hacia dónde se fue) y el parte policial.',
    abogado: 'Sí, si hay lesionados: el trámite de la cobertura especial tiene sus pasos.',
    escribano: 'Acta sobre filmaciones de terceros.',
    kb: ['sin_seguro_fuga', 'policia_denuncia', 'testigos'],
  },
  sin_seguro: {
    enElLugar: ['Datos completos del conductor y del dueño', 'Foto de licencia y libreta', 'Que quede en el parte que no tiene SOA', 'Testigos'],
    reclamo: 'Lesiones: cobertura especial (aseguradora asignada por UNASEV). Daños materiales: contra el responsable, con su patrimonio.',
    pruebaClave: 'Identificación completa del conductor y del propietario del vehículo.',
    abogado: 'Sí: sin aseguradora del otro lado, cobrar depende de cómo se plantee el reclamo.',
    escribano: 'Certificación de firmas si se llega a un acuerdo de pago.',
    kb: ['sin_seguro_fuga', 'danos_materiales', 'oferta'],
  },
  pasajero: {
    enElLugar: ['Pedir atención médica', 'Matrícula, línea y número de coche', 'Guardar el boleto o la captura del viaje', 'Datos de otros pasajeros'],
    reclamo: 'Como tercero: SOA del vehículo responsable, con las exclusiones de la ley.',
    pruebaClave: 'Probar que ibas en ese vehículo: boleto, viaje en la aplicación, testigos.',
    abogado: 'Sí: hay que definir contra qué vehículo y qué seguro conviene ir.',
    escribano: 'Acta sobre el registro del viaje en la aplicación.',
    kb: ['pasajero', 'soa_excluidos', 'soa_reclamo', 'atencion_medica'],
  },
  animal: {
    enElLugar: ['Señalizar', '911 o Policía Caminera', 'Fotos del animal y de su marca o caravana', 'Alambrados y porteras cercanas'],
    reclamo: 'Contra el dueño o quien tenía el animal a su cuidado, si se lo identifica. Si no, tu propio seguro según tu cobertura.',
    pruebaClave: 'La marca o caravana del animal y el parte policial.',
    abogado: 'Sí, para definir contra quién ir y con qué prueba.',
    escribano: 'Acta del estado del alambrado o la portera, antes de que lo arreglen.',
    kb: ['animal', 'policia_denuncia', 'aviso_seguro'],
  },
  objeto: {
    enElLugar: ['Señalizar', 'Fotos del pozo u obstáculo con algo que dé escala', 'Fotos de la falta de señalización', 'Vecinos que sepan desde cuándo está así'],
    reclamo: 'Tu propio seguro según tu cobertura. Si el daño lo causó un pozo o una obra sin señalizar, puede corresponder reclamar a quien debía mantener la vía.',
    pruebaClave: 'El estado del lugar el mismo día: se tapa o se señaliza en poco tiempo.',
    abogado: 'Si se va a reclamar a un organismo o a una empresa.',
    escribano: 'Acta de constatación del lugar, cuanto antes.',
    kb: ['pozo_obra', 'escribano_acta', 'aviso_seguro'],
  },
});
