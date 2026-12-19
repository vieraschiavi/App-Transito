// Fotos de archivo para la demo: fotografías REALES de siniestros, publicadas con licencia libre en
// Wikimedia Commons. No son de clientes ni corresponden a los casos sintéticos de la demo: están para
// que el legajo de ejemplo se vea como uno de verdad. Los archivos viven en img/casos/.
//
// La licencia obliga a dar crédito: autor, licencia y enlace al original van acá y se muestran en la
// app (visor de cada foto, Privacidad) y en la landing. Cambios sobre el original: se redujo el tamaño,
// se quitaron los metadatos, se recortaron dos tomas y se difuminaron matrículas y rostros.
// Las fotos CC BY-SA se redistribuyen bajo su misma licencia.

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';

/** @typedef {{id: string, archivo: string, titulo: string, autor: string, licencia: string, fuente: string}} FotoDemo */

/** @type {readonly FotoDemo[]} */
export const FOTOS = Object.freeze([
  { id: 'choque-lateral', archivo: 'choque-lateral.jpg', titulo: 'Auto con impacto lateral', autor: 'Kskhh', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}Sideway_slam_of_a_car.jpg` },
  { id: 'choque-cruce', archivo: 'choque-cruce.jpg', titulo: 'Choque en un cruce con vuelco', autor: 'Charles Edward Miller', licencia: 'CC BY-SA 2.0', fuente: `${COMMONS}Car_Crash_7-1-18_2245_(42450608354).jpg` },
  { id: 'moto-auto', archivo: 'moto-auto.jpg', titulo: 'Moto contra auto en un cruce', autor: 'Chmee2', licencia: 'CC BY-SA 3.0', fuente: `${COMMONS}Car_vs_motorcycle_accident.jpg` },
  { id: 'bici-auto', archivo: 'bici-auto.jpg', titulo: 'Bicicleta bajo un auto', autor: 'Petar Milošević', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}Bicycle-car_accident.jpg` },
  { id: 'cadena-autopista', archivo: 'cadena-autopista.jpg', titulo: 'Choque múltiple en autopista', autor: 'sv1ambo', licencia: 'CC BY 2.0', fuente: `${COMMONS}Multi_vehicle_accident_-_M4_Motorway,_Sydney,_NSW_(8076208846).jpg` },
  { id: 'espejo-roto', archivo: 'espejo-roto.jpg', titulo: 'Espejo lateral roto', autor: 'Ildar Sagdejev (Specious)', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}2010-03-08_Shattered_side_mirror_on_BMW.jpg` },
  { id: 'puerta-abollada', archivo: 'puerta-abollada.jpg', titulo: 'Puerta abollada', autor: 'Garitzko', licencia: 'Dominio público', fuente: `${COMMONS}Damaged_car_door.jpg` },
  { id: 'paragolpes-roto', archivo: 'paragolpes-roto.jpg', titulo: 'Paragolpes delantero roto', autor: 'Santeri Viinamäki', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}Broken_car_front_bumper.jpg` },
  { id: 'despiste-arbol', archivo: 'despiste-arbol.jpg', titulo: 'Auto contra un árbol, interior', autor: 'Rico Loeb', licencia: 'CC0', fuente: `${COMMONS}Car_collision_with_tree.jpg` },
  { id: 'choque-arbol', archivo: 'choque-arbol.jpg', titulo: 'Auto contra un árbol', autor: 'Pacopac', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}Cotxe_accidentat_contra_un_arbre_al_Barri_de_la_Llum,_Xirivella_01.jpg` },
  { id: 'frente-roto-azul', archivo: 'frente-roto-azul.jpg', titulo: 'Frente destruido de un auto azul', autor: 'P.J.L Laurens', licencia: 'CC BY 2.5', fuente: `${COMMONS}Crashed_Opel_Astra_F.jpg` },
  { id: 'frente-roto-negro', archivo: 'frente-roto-negro.jpg', titulo: 'Frente destruido de un auto negro', autor: 'Riley (NZ Car Freak)', licencia: 'CC BY 2.0', fuente: `${COMMONS}Crashed_Subaru_Legacy_(28178565471).jpg` },
  { id: 'guardarrail', archivo: 'guardarrail.jpg', titulo: 'Resto de un auto en un guardarraíl', autor: 'Magpieturtle', licencia: 'CC BY 4.0', fuente: `${COMMONS}Car_part_stuck_in_guard_rail_on_grays_ferry_avenue,_Philadelphia.jpg` },
  { id: 'pozo', archivo: 'pozo.jpg', titulo: 'Pozo en la calzada', autor: 'Autor anónimo («En la calle»)', licencia: 'CC0', fuente: `${COMMONS}Otro_bache.jpg` },
  { id: 'cruce-bomberos', archivo: 'cruce-bomberos.jpg', titulo: 'Cruce con bomberos tras un siniestro', autor: 'Fastily', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}Car_Accident_1_2024-05-14.jpg` },
  { id: 'frente-golpeado', archivo: 'frente-golpeado.jpg', titulo: 'Frente golpeado de un auto negro', autor: 'Ryanandlenny', licencia: 'CC BY 3.0', fuente: `${COMMONS}Damaged_Impala.jpg` },
  { id: 'frente-destruido', archivo: 'frente-destruido.jpg', titulo: 'Frente destruido de un auto dorado', autor: 'Ryanandlenny', licencia: 'CC BY 3.0', fuente: `${COMMONS}Hyundai_Elantra_Accident_II.jpg` },
  { id: 'choque-alcance', archivo: 'choque-alcance.jpg', titulo: 'Choque por alcance en ruta', autor: 'Matthew Johnson (Candeadly)', licencia: 'CC BY 4.0', fuente: `${COMMONS}Car_accident_I-40_Orange_County.jpg` },
  { id: 'omnibus-auto', archivo: 'omnibus-auto.jpg', titulo: 'Ómnibus y auto tras un choque', autor: 'Dada1960', licencia: 'CC BY-SA 3.0', fuente: `${COMMONS}Accident_Between_Car_and_City_Bus_-_April_2013.jpg` },
  { id: 'vaca-ruta', archivo: 'vaca-ruta.jpg', titulo: 'Vaca echada en la ruta', autor: 'Hydrosami', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}Cow_lying_on_the_road.jpg` },
  { id: 'toro-camino', archivo: 'toro-camino.jpg', titulo: 'Vacuno cruzando un camino', autor: 'Els holmes', licencia: 'CC BY-SA 4.0', fuente: `${COMMONS}Cattle_crossing_road_near_the_Songhor_Lagoon.jpg` },
  { id: 'ganado-cruzando', archivo: 'ganado-cruzando.jpg', titulo: 'Ganado cruzando la ruta', autor: 'James Wasswa', licencia: 'CC0', fuente: `${COMMONS}Cows_crossing.jpg` },
]);

const POR_ID = Object.fromEntries(FOTOS.map((f) => [f.id, f]));

// Qué fotos lleva el legajo de ejemplo de cada tipo de caso, en orden, y como qué evidencia se cargan.
// Una misma foto puede servir a más de un tipo, pero nunca se repite dentro de un caso.
const USOS = Object.freeze({
  choque: [['choque-cruce', 'panoramica'], ['choque-alcance', 'posicion'], ['choque-lateral', 'danos_propios'], ['frente-roto-negro', 'danos_tercero']],
  moto: [['moto-auto', 'posicion'], ['paragolpes-roto', 'danos_tercero'], ['cruce-bomberos', 'panoramica']],
  peaton: [['cruce-bomberos', 'panoramica'], ['frente-golpeado', 'danos_propios']],
  ciclista: [['bici-auto', 'posicion'], ['espejo-roto', 'danos_propios'], ['cruce-bomberos', 'entorno']],
  cadena: [['cadena-autopista', 'panoramica'], ['choque-alcance', 'posicion'], ['paragolpes-roto', 'danos_propios'], ['frente-destruido', 'danos_tercero'], ['frente-roto-azul', 'danos_tercero']],
  estacionado: [['puerta-abollada', 'danos_propios'], ['espejo-roto', 'danos_propios']],
  fuga: [['guardarrail', 'entorno'], ['cruce-bomberos', 'panoramica']],
  sin_seguro: [['choque-lateral', 'danos_propios'], ['frente-roto-azul', 'danos_tercero'], ['choque-cruce', 'panoramica']],
  pasajero: [['omnibus-auto', 'panoramica'], ['frente-destruido', 'otros']],
  animal: [['ganado-cruzando', 'panoramica'], ['frente-golpeado', 'danos_propios'], ['vaca-ruta', 'entorno'], ['toro-camino', 'entorno']],
  objeto: [['choque-arbol', 'panoramica'], ['despiste-arbol', 'danos_propios'], ['guardarrail', 'entorno'], ['pozo', 'entorno']],
});

/** Fotos del legajo de ejemplo de un tipo de caso, cada una con la categoría de evidencia que representa. */
export function fotosPara(tipo) {
  return (USOS[tipo] ?? []).map(([id, categoria]) => ({ ...POR_ID[id], categoria }));
}

/** Por tipo de caso; la primera es la portada (landing y lista de casos). */
export const FOTOS_DEMO = Object.freeze(Object.fromEntries(Object.keys(USOS).map((t) => [t, fotosPara(t)])));

/** Lista de créditos, para mostrar en la app y en la landing. */
export function creditosDeFotos() {
  return FOTOS.map(({ titulo, autor, licencia, fuente, archivo }) => ({ titulo, autor, licencia, fuente, archivo }));
}

export const credito = (f) => `${f.autor} · ${f.licencia}`;
