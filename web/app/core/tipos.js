// MV Tránsito · tipos de siniestro, estados del legajo y categorías de evidencia.
// Motor sin DOM: este archivo se importa igual desde el navegador, el APK y Node (tests).

export const TIPOS = Object.freeze([
  { id: 'choque', nombre: 'Choque entre vehículos', corto: 'Choque', icono: 'autos',
    resumen: 'Dos vehículos, con o sin lesionados.' },
  { id: 'moto', nombre: 'Siniestro en moto', corto: 'Moto', icono: 'moto',
    resumen: 'Ibas en moto o chocaste con una.' },
  { id: 'peaton', nombre: 'Atropello de peatón', corto: 'Peatón', icono: 'peaton',
    resumen: 'Un peatón resultó embestido.' },
  { id: 'ciclista', nombre: 'Siniestro con ciclista', corto: 'Ciclista', icono: 'bici',
    resumen: 'Bicicleta o monopatín involucrado.' },
  { id: 'cadena', nombre: 'Choque en cadena', corto: 'En cadena', icono: 'cadena',
    resumen: 'Tres o más vehículos.' },
  { id: 'estacionado', nombre: 'Me chocaron el auto estacionado', corto: 'Estacionado', icono: 'estacionado',
    resumen: 'Encontraste el daño al volver.' },
  { id: 'fuga', nombre: 'El otro conductor se fugó', corto: 'Fuga', icono: 'fuga',
    resumen: 'Chocó y se fue sin dejar datos.' },
  { id: 'sin_seguro', nombre: 'El otro vehículo no tiene seguro', corto: 'Sin seguro', icono: 'sinseguro',
    resumen: 'El responsable circulaba sin SOA.' },
  { id: 'pasajero', nombre: 'Iba como pasajero', corto: 'Pasajero', icono: 'bus',
    resumen: 'Ómnibus, taxi, aplicación o auto de un conocido.' },
  { id: 'animal', nombre: 'Choque con animal suelto', corto: 'Animal', icono: 'animal',
    resumen: 'Animal en la ruta o en la calle.' },
  { id: 'objeto', nombre: 'Despiste, pozo u objeto fijo', corto: 'Sin terceros', icono: 'cono',
    resumen: 'Columna, pozo, obra sin señalizar o despiste.' },
]);

export const TIPO_POR_ID = Object.freeze(Object.fromEntries(TIPOS.map((t) => [t.id, t])));

// El orden es el recorrido normal de un legajo. `quien` dice de quién depende el paso siguiente.
export const ESTADOS = Object.freeze([
  { id: 'en_calle', nombre: 'En el lugar', color: 'rojo', quien: 'cliente',
    detalle: 'Se están juntando los datos en el lugar del siniestro.' },
  { id: 'abierto', nombre: 'Abierto', color: 'ambar', quien: 'cliente',
    detalle: 'Legajo armado. Falta completarlo o enviarlo al profesional.' },
  { id: 'en_revision', nombre: 'En revisión', color: 'azul', quien: 'experto',
    detalle: 'El profesional está estudiando el caso.' },
  { id: 'reclamo', nombre: 'Reclamo presentado', color: 'violeta', quien: 'experto',
    detalle: 'Se presentó el reclamo ante la aseguradora o el responsable.' },
  { id: 'negociacion', nombre: 'En negociación', color: 'violeta', quien: 'experto',
    detalle: 'Hay una oferta o se está negociando.' },
  { id: 'cerrado', nombre: 'Cerrado', color: 'verde', quien: 'nadie',
    detalle: 'Caso terminado.' },
]);

export const ESTADO_POR_ID = Object.freeze(Object.fromEntries(ESTADOS.map((e) => [e.id, e])));

// Categorías de foto. `guia` es lo que se le dice a la persona en la calle.
export const CATEGORIAS_FOTO = Object.freeze([
  { id: 'panoramica', nombre: 'Panorámica del lugar', guia: 'De lejos, que se vean los vehículos, la calle y las esquinas.' },
  { id: 'posicion', nombre: 'Posición final de los vehículos', guia: 'Antes de moverlos, desde los cuatro lados.' },
  { id: 'danos_propios', nombre: 'Daños de tu vehículo', guia: 'De cerca y de lejos, cada golpe.' },
  { id: 'danos_tercero', nombre: 'Daños del otro vehículo', guia: 'Los puntos de impacto del otro.' },
  { id: 'matricula_tercero', nombre: 'Matrícula del otro', guia: 'Que se lea completa.' },
  { id: 'documentos_tercero', nombre: 'Documentos del otro conductor', guia: 'Licencia de conducir y libreta de propiedad.' },
  { id: 'seguro_tercero', nombre: 'Seguro del otro', guia: 'Comprobante o tarjeta del seguro: aseguradora y número de póliza.' },
  { id: 'entorno', nombre: 'Señales, semáforos y frenadas', guia: 'Carteles de PARE o ceda el paso, semáforos, marcas en el pavimento, pozos.' },
  { id: 'lesiones', nombre: 'Lesiones visibles', guia: 'Solo si la persona está de acuerdo.' },
  { id: 'otros', nombre: 'Otros documentos', guia: 'Parte policial, recetas, presupuestos, boletas.' },
]);

export const CATEGORIA_POR_ID = Object.freeze(Object.fromEntries(CATEGORIAS_FOTO.map((c) => [c.id, c])));

export const COBERTURAS = Object.freeze([
  { id: 'soa', nombre: 'Solo SOA (obligatorio)' },
  { id: 'terceros', nombre: 'Responsabilidad civil / terceros' },
  { id: 'terceros_completo', nombre: 'Terceros completo (robo, incendio)' },
  { id: 'total', nombre: 'Todo riesgo' },
  { id: 'ninguno', nombre: 'Sin seguro' },
  { id: 'nose', nombre: 'No sé' },
]);
