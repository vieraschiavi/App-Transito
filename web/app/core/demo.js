// Demo 360°: un usuario, dos vehículos y once legajos —uno por cada tipo de siniestro— en distintas
// etapas, de "todavía en la calle" a "cerrado". TODO ES SINTÉTICO: personas, matrículas, pólizas y
// aseguradoras son inventadas (por eso las aseguradoras llevan "(demo)" y no son las del directorio).
// Las fotos son de archivo: fotografías reales con licencia libre (ver fotos_demo.js), que no
// corresponden a estos casos. Si falta alguna, entra una ilustración que dice a la vista que no es una foto.
// Determinista: mismas entradas, mismos legajos.

import { TIPO_POR_ID, CATEGORIA_POR_ID } from './tipos.js';
import { numeroLegajo } from './legajo.js';
import { FOTOS_POR_TIPO } from './guia.js';
import { fotosPara, credito } from './fotos_demo.js';

export const USUARIO_DEMO = Object.freeze({ nombre: 'Lucía Fernández', email: 'lucia.demo@gmail.com', telefono: '099 000 111', demo: true });

const VEHICULOS = Object.freeze([
  { id: 'veh_demo_1', marca: 'Volkswagen', modelo: 'Gol', anio: 2019, matricula: 'SDM 1001', aseguradora: 'Seguros del Plata (demo)', poliza: 'DP-448120', cobertura: 'terceros_completo', vencimiento: '', principal: true },
  { id: 'veh_demo_2', marca: 'Yumbo', modelo: 'GS 125', anio: 2022, matricula: 'SDM 2002', aseguradora: 'Aseguradora Oriental (demo)', poliza: 'AO-90377', cobertura: 'soa', vencimiento: '' },
]);

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

// dias: hace cuánto fue. eventos: [díasDespuésDelHecho, actor, acción, detalle].
const CASOS = Object.freeze([
  {
    tipo: 'estacionado', dias: 0.15, estado: 'en_calle', vehiculo: 0, lesionados: false, fotos: 2,
    lugar: 'Benito Blanco y Av. Brasil, Pocitos, Montevideo', gps: [-34.9133, -56.1517],
    relato: '', policia: null, aviso: false, terceros: [], testigos: [],
    pasos: ['heridos', 'seguridad', 'tipo', 'lugar'],
    eventos: [], chat: [['yo', 'Me chocaron el auto estacionado, recién lo encuentro'], ['vera', 'kb:estacionado']],
  },
  {
    tipo: 'choque', dias: 2, estado: 'abierto', vehiculo: 0, lesionados: false, fotos: 7,
    lugar: 'Av. Italia y Comercio, Montevideo', gps: [-34.8889, -56.1372],
    relato: 'Circulaba por Av. Italia hacia el este con luz verde. Al cruzar Comercio, una camioneta que venía por Comercio cruzó y me impactó en la puerta trasera derecha. Frené pero no llegué a evitarlo. La camioneta quedó en el medio del cruce.',
    policia: { intervino: true, seccional: 'Seccional 9.ª', novedad: 'D-2026-118834' }, aviso: true,
    terceros: [{ nombre: 'Rodrigo Suárez (demo)', ci: '3.111.222-3', telefono: '098 000 222', matricula: 'SDM 3040', marca: 'Fiat', modelo: 'Strada', aseguradora: 'Aseguradora Oriental (demo)', poliza: 'AO-77120', rol: 'Conductor del otro vehículo' }],
    testigos: [{ nombre: 'Marta Olivera (demo)', telefono: '091 000 333', nota: 'Esperaba el ómnibus en la esquina; vio el semáforo.' }],
    pasos: 'todos',
    eventos: [[0.02, 'vera', 'Guía completada', 'Todos los pasos en el lugar'], [0.2, 'cliente', 'Aviso a la aseguradora', 'Siniestro n.º DP-S-55102'], [0.25, 'sistema', 'Legajo sellado', '7 archivos']],
    chat: [['yo', '¿Quién me paga el arreglo del auto?'], ['vera', 'kb:danos_materiales'], ['yo', 'La matrícula del otro es SDM 3040 y está en Aseguradora Oriental, póliza AO-77120'], ['vera', 'Listo, lo anoté en el legajo.']],
    sellar: true,
  },
  {
    tipo: 'objeto', dias: 5, estado: 'abierto', vehiculo: 0, lesionados: false, fotos: 5,
    lugar: 'Camino Carrasco casi Felipe Cardoso, Montevideo', gps: [-34.8716, -56.0893],
    relato: 'De noche, con lluvia, agarré un pozo profundo que ocupaba medio carril y no tenía ninguna señalización. Reventó la cubierta delantera derecha y se dobló la llanta. No había otros vehículos involucrados.',
    policia: { intervino: false, seccional: '', novedad: '' }, aviso: true, terceros: [],
    testigos: [{ nombre: 'Kiosco de la esquina (demo)', telefono: '092 000 444', nota: 'Dicen que el pozo está así hace más de un mes.' }],
    pasos: 'todos',
    eventos: [[0.3, 'cliente', 'Aviso a la aseguradora', 'Siniestro n.º DP-S-55017'], [1, 'cliente', 'Enviado al escribano', 'WhatsApp'], [2, 'experto', 'Nota del profesional', 'Esc. Maximiliano Piñero']],
    notas: [[2, 'Esc. Maximiliano Piñero', 'Coordinada constatación del pozo para mañana 9 h, antes de que lo tapen. Llevar el vehículo sin reparar.']],
    derivaciones: [[1, 'escribano', 'WhatsApp']],
    chat: [['yo', 'Caí en un pozo sin señalizar, ¿puedo reclamar?'], ['vera', 'kb:pozo_obra']], sellar: true,
  },
  {
    tipo: 'peaton', dias: 9, estado: 'en_revision', vehiculo: 0, lesionados: true, lesionadosDetalle: 'Peatón con golpe en la pierna, trasladado a la emergencia',
    fotos: 6, lugar: '18 de Julio y Ejido, Montevideo', gps: [-34.9058, -56.1869],
    relato: 'Doblaba de Ejido a 18 de Julio a baja velocidad. Un peatón cruzó entre dos ómnibus detenidos, fuera de la senda peatonal. Lo toqué con el paragolpes. Me detuve, llamé al 911 y me quedé hasta que llegó la ambulancia y la Policía. Espirometría: 0,0.',
    policia: { intervino: true, seccional: 'Seccional 1.ª', novedad: 'D-2026-117201' }, aviso: true,
    terceros: [{ nombre: 'Peatón: Héctor Rivas (demo)', ci: '', telefono: '094 000 555', rol: 'Peatón lesionado' }],
    testigos: [{ nombre: 'Guarda del ómnibus (demo)', telefono: '', nota: 'Línea 121, coche 88.' }],
    pasos: 'todos',
    eventos: [[0.4, 'cliente', 'Aviso a la aseguradora', 'Siniestro n.º DP-S-54870'], [1, 'cliente', 'Enviado al abogado', 'WhatsApp'], [1.2, 'experto', 'Cambio de estado', 'Abierto → En revisión'], [3, 'experto', 'Nota del profesional', 'Dr. Mateo Pacheco']],
    notas: [[3, 'Dr. Mateo Pacheco', 'Hay citación de Fiscalía para la semana próxima. No declarar sin estar presente. Pedir filmación de las cámaras del cruce.']],
    derivaciones: [[1, 'abogado', 'WhatsApp']],
    chat: [['yo', 'Atropellé a un peatón, me citaron de fiscalía'], ['vera', 'kb:penal']], sellar: true,
  },
  {
    tipo: 'cadena', dias: 20, estado: 'en_revision', vehiculo: 0, lesionados: false, fotos: 8,
    lugar: 'Rambla República de México y Av. Bolivia, Montevideo', gps: [-34.8958, -56.0683],
    relato: 'Estaba detenida en la fila del semáforo. Sentí un golpe fuerte de atrás que me empujó contra el auto de adelante. Fue un solo golpe de atrás y después el de adelante.',
    policia: { intervino: true, seccional: 'Seccional 14.ª', novedad: 'D-2026-112590' }, aviso: true,
    terceros: [
      { nombre: 'Néstor Pintos (demo)', telefono: '095 000 666', matricula: 'SDM 5120', marca: 'Chevrolet', modelo: 'Onix', aseguradora: 'Seguros del Plata (demo)', poliza: 'DP-300981', rol: 'Conductor de atrás' },
      { nombre: 'Ana Laura Sosa (demo)', telefono: '096 000 777', matricula: 'SDM 6231', marca: 'Renault', modelo: 'Kwid', aseguradora: 'Aseguradora Oriental (demo)', poliza: 'AO-51244', rol: 'Conductora de adelante' },
    ],
    testigos: [], pasos: 'todos',
    eventos: [[0.5, 'cliente', 'Aviso a la aseguradora', 'Siniestro n.º DP-S-54233'], [2, 'cliente', 'Enviado al abogado', 'Mail'], [2.5, 'experto', 'Cambio de estado', 'Abierto → En revisión']],
    notas: [[4, 'Dr. Mateo Pacheco', 'Dos aseguradoras involucradas. No firmar la conformidad que mandó la del vehículo de atrás hasta revisar los presupuestos.']],
    derivaciones: [[2, 'abogado', 'Mail']], chat: [['yo', 'Me chocaron de atrás y choqué al de adelante'], ['vera', 'kb:cadena']], sellar: true,
  },
  {
    tipo: 'moto', dias: 40, estado: 'reclamo', vehiculo: 1, lesionados: true, lesionadosDetalle: 'Fractura de muñeca izquierda; 30 días de reposo',
    fotos: 7, lugar: 'Bv. Artigas y Av. Garibaldi, Montevideo', gps: [-34.8826, -56.1701],
    relato: 'Iba en la moto por Bv. Artigas. Un auto que estaba estacionado salió sin mirar y me cerró. Caí hacia la izquierda. Tenía casco y chaleco. Me trasladó la emergencia móvil.',
    policia: { intervino: true, seccional: 'Seccional 4.ª', novedad: 'D-2026-104411' }, aviso: true,
    terceros: [{ nombre: 'Gabriel Techera (demo)', ci: '2.999.888-7', telefono: '097 000 888', matricula: 'SDM 7342', marca: 'Hyundai', modelo: 'HB20', aseguradora: 'Seguros del Plata (demo)', poliza: 'DP-610055', rol: 'Conductor del auto' }],
    testigos: [{ nombre: 'Repartidor que venía atrás (demo)', telefono: '093 000 999', nota: 'Vio la maniobra.' }], pasos: 'todos',
    eventos: [[1, 'cliente', 'Enviado al abogado', 'WhatsApp'], [2, 'experto', 'Cambio de estado', 'Abierto → En revisión'], [28, 'experto', 'Cambio de estado', 'En revisión → Reclamo presentado'], [28, 'experto', 'Nota del profesional', 'Dr. Mateo Pacheco']],
    notas: [[28, 'Dr. Mateo Pacheco', 'Reclamo por SOA presentado ante la aseguradora del auto con parte policial, certificados médicos y declaración jurada. Corren 30 días hábiles.']],
    derivaciones: [[1, 'abogado', 'WhatsApp']], reclamoDias: 28,
    chat: [['yo', '¿Cómo reclamo por las lesiones?'], ['vera', 'kb:soa_reclamo']], sellar: true,
  },
  {
    tipo: 'ciclista', dias: 75, estado: 'negociacion', vehiculo: 0, lesionados: true, lesionadosDetalle: 'Ciclista con escoriaciones; alta el mismo día',
    fotos: 6, lugar: 'Av. Rivera y Soca, Montevideo', gps: [-34.9017, -56.1561],
    relato: 'Abrí la puerta del auto estacionado y un ciclista que venía por la derecha la chocó. Cayó al pavimento. Llamé a la emergencia y me quedé en el lugar.',
    policia: { intervino: true, seccional: 'Seccional 10.ª', novedad: 'D-2026-091173' }, aviso: true,
    terceros: [{ nombre: 'Ciclista: Diego Barrios (demo)', telefono: '098 111 000', rol: 'Ciclista lesionado' }], testigos: [], pasos: 'todos',
    eventos: [[1, 'cliente', 'Enviado al abogado', 'WhatsApp'], [3, 'experto', 'Cambio de estado', 'Abierto → En revisión'], [50, 'experto', 'Cambio de estado', 'En revisión → En negociación']],
    notas: [[50, 'Dr. Mateo Pacheco', 'La aseguradora asumió el reclamo del ciclista. Queda resolver el daño de la bicicleta: hay una propuesta por escrito.'], [60, 'Esc. Maximiliano Piñero', 'Si se acepta la propuesta, se certifican las firmas del acuerdo.']],
    derivaciones: [[1, 'abogado', 'WhatsApp']], chat: [['yo', 'Me ofrecen un arreglo'], ['vera', 'kb:oferta']], sellar: true,
  },
  {
    tipo: 'fuga', dias: 130, estado: 'reclamo', vehiculo: 1, lesionados: true, lesionadosDetalle: 'Esguince de tobillo y golpes; 15 días de reposo',
    fotos: 4, lugar: 'Ruta 5 km 23, Las Piedras, Canelones', gps: [-34.7202, -56.2195],
    relato: 'Iba en la moto por la ruta. Una camioneta gris me rozó al adelantar y me tiró a la banquina. No se detuvo. Alcancé a ver que la matrícula empezaba con A y terminaba en 47.',
    policia: { intervino: true, seccional: 'Policía Caminera', novedad: 'PC-2026-06644' }, aviso: true, terceros: [],
    testigos: [{ nombre: 'Camionero que paró a ayudar (demo)', telefono: '099 222 000', nota: 'Vio la camioneta gris irse hacia el norte.' }], pasos: 'todos',
    eventos: [[2, 'cliente', 'Enviado al abogado', 'WhatsApp'], [5, 'experto', 'Cambio de estado', 'Abierto → En revisión'], [30, 'experto', 'Cambio de estado', 'En revisión → Reclamo presentado']],
    notas: [[30, 'Dr. Mateo Pacheco', 'Iniciado el trámite de cobertura especial. UNASEV asignó aseguradora; el reclamo se presentó ante ella con el parte de Caminera.']],
    derivaciones: [[2, 'abogado', 'WhatsApp']], reclamoDias: 30, reclamoRespondido: true,
    chat: [['yo', 'Me chocó una camioneta y se fugó'], ['vera', 'kb:sin_seguro_fuga']], sellar: true,
  },
  {
    tipo: 'sin_seguro', dias: 200, estado: 'negociacion', vehiculo: 0, lesionados: false, fotos: 6,
    lugar: 'Av. Millán y Raffo, Montevideo', gps: [-34.8553, -56.2031],
    relato: 'Un auto no respetó el cartel de PARE y me chocó en el guardabarros delantero izquierdo. El conductor reconoció ante la Policía que no tenía SOA vigente.',
    policia: { intervino: true, seccional: 'Seccional 12.ª', novedad: 'D-2026-061928' }, aviso: true,
    terceros: [{ nombre: 'Wilson Méndez (demo)', ci: '4.000.111-2', telefono: '091 333 000', matricula: 'SDM 8453', marca: 'Chery', modelo: 'QQ', aseguradora: '', poliza: '', rol: 'Conductor y propietario, sin SOA' }],
    testigos: [], pasos: 'todos',
    eventos: [[1, 'cliente', 'Enviado al abogado', 'WhatsApp'], [4, 'experto', 'Cambio de estado', 'Abierto → En revisión'], [120, 'experto', 'Cambio de estado', 'En revisión → En negociación']],
    notas: [[120, 'Dr. Mateo Pacheco', 'El responsable propone pagar el arreglo en cuotas. Redactar acuerdo con reconocimiento de deuda.'], [125, 'Esc. Maximiliano Piñero', 'Acuerdo listo para firmar con certificación de firmas.']],
    derivaciones: [[1, 'abogado', 'WhatsApp'], [121, 'escribano', 'Mail']], chat: [['yo', 'El otro no tiene seguro'], ['vera', 'kb:sin_seguro_fuga']], sellar: true,
  },
  {
    tipo: 'animal', dias: 300, estado: 'cerrado', vehiculo: 0, lesionados: false, fotos: 5,
    lugar: 'Ruta 8 km 61, Canelones', gps: [-34.5761, -55.7712],
    relato: 'De noche, un caballo suelto cruzó la ruta. No pude frenar a tiempo. Daños en el frente del auto. El animal tenía marca. Había una portera abierta a unos 100 metros.',
    policia: { intervino: true, seccional: 'Policía Caminera', novedad: 'PC-2026-01187' }, aviso: true, terceros: [],
    testigos: [], pasos: 'todos',
    eventos: [[1, 'cliente', 'Enviado al abogado', 'WhatsApp'], [3, 'experto', 'Cambio de estado', 'Abierto → En revisión'], [60, 'experto', 'Cambio de estado', 'En revisión → Reclamo presentado'], [210, 'experto', 'Cambio de estado', 'Reclamo presentado → Cerrado']],
    notas: [[210, 'Dr. Mateo Pacheco', 'Caso cerrado: la aseguradora propia cubrió la reparación con la franquicia de la póliza.']],
    derivaciones: [[1, 'abogado', 'WhatsApp']], chat: [['yo', 'Choqué con un caballo en la ruta'], ['vera', 'kb:animal']], sellar: true,
  },
  {
    tipo: 'pasajero', dias: 612, estado: 'reclamo', vehiculo: null, lesionados: true, lesionadosDetalle: 'Golpe en la rodilla al caer dentro del ómnibus',
    fotos: 3, lugar: 'Av. 8 de Octubre y Garibaldi, Montevideo', gps: [-34.8807, -56.1636],
    relato: 'Viajaba parada en un ómnibus. Frenó de golpe para no chocar a un auto y caí contra un asiento. Me atendieron en la emergencia el mismo día. Guardé el boleto.',
    policia: { intervino: false, seccional: '', novedad: '' }, aviso: false,
    terceros: [{ nombre: 'Empresa de transporte (demo)', matricula: 'SDM 9564', rol: 'Ómnibus, línea 300, coche 42' }],
    testigos: [{ nombre: 'Pasajera sentada adelante (demo)', telefono: '092 444 000', nota: '' }], pasos: 'todos',
    eventos: [[400, 'cliente', 'Enviado al abogado', 'WhatsApp'], [402, 'experto', 'Cambio de estado', 'Abierto → En revisión'], [600, 'experto', 'Cambio de estado', 'En revisión → Reclamo presentado']],
    notas: [[402, 'Dr. Mateo Pacheco', 'Atención: el plazo de 2 años del SOA vence en pocos meses. Prioridad alta.'], [600, 'Dr. Mateo Pacheco', 'Reclamo presentado dentro del plazo.']],
    derivaciones: [[400, 'abogado', 'WhatsApp']], reclamoDias: 600,
    chat: [['yo', '¿Hasta cuándo puedo reclamar?'], ['vera', 'kb:plazos']], sellar: true,
  },
]);

const COLORES = { panoramica: '#2563c9', posicion: '#0e8f6f', danos_propios: '#d93a40', danos_tercero: '#e39a2e', matricula_tercero: '#6b4bd8', documentos_tercero: '#55657b', seguro_tercero: '#0e8f6f', entorno: '#17385e', lesiones: '#b3262c', otros: '#7c8aa0' };

/** Ilustración SVG que hace de "foto" en la demo. Lleva escrito que es una ilustración. */
export function ilustracion(categoria, tipo, n) {
  const c = COLORES[categoria] ?? '#2563c9';
  const nombre = CATEGORIA_POR_ID[categoria]?.nombre ?? categoria;
  const desplazo = (n * 37) % 120;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe0f5"/><stop offset="1" stop-color="#eef3fa"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#c)"/>
<rect y="360" width="800" height="240" fill="#3b4656"/>
<g stroke="#f5b83d" stroke-width="8" stroke-dasharray="46 34"><path d="M0 480h800"/></g>
<rect x="${60 + desplazo}" y="250" width="120" height="110" rx="6" fill="#b9c6d8"/><rect x="${620 - desplazo / 2}" y="220" width="90" height="140" rx="6" fill="#a9b8cc"/>
<g transform="translate(${150 + desplazo} 330)"><rect x="0" y="40" width="270" height="70" rx="18" fill="${c}"/><path d="M45 40 82 0h110l40 40z" fill="${c}" opacity=".85"/><circle cx="62" cy="112" r="26" fill="#1c2430"/><circle cx="212" cy="112" r="26" fill="#1c2430"/><path d="M92 8h46v30H62zM148 8h40l26 30h-66z" fill="#eaf1fb"/></g>
<g transform="translate(${430 + desplazo / 3} 350) rotate(${n % 2 ? 7 : -6})"><rect x="0" y="34" width="230" height="62" rx="16" fill="#8a97aa"/><path d="M38 34 70 0h96l34 34z" fill="#8a97aa" opacity=".85"/><circle cx="52" cy="98" r="23" fill="#1c2430"/><circle cx="182" cy="98" r="23" fill="#1c2430"/></g>
<g fill="#f5b83d"><path d="m400 300 12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3z" opacity=".9"/></g>
<rect x="0" y="0" width="800" height="66" fill="#0a1a2f" opacity=".92"/>
<text x="24" y="42" font-family="system-ui,Segoe UI,Arial" font-size="24" font-weight="700" fill="#fff">${esc(nombre)}</text>
<rect x="0" y="548" width="800" height="52" fill="#0a1a2f" opacity=".86"/>
<text x="24" y="581" font-family="system-ui,Segoe UI,Arial" font-size="19" fill="#f5b83d">ILUSTRACIÓN DE DEMO · ${esc(TIPO_POR_ID[tipo]?.corto ?? tipo)} · no es una foto real</text>
</svg>`;
}

const PASOS_TODOS = ['heridos', 'seguridad', 'tipo', 'lugar', 'fotos', 'tercero', 'testigos', 'policia', 'relato', 'cuidado', 'cierre'];

/** Arma los datos de la demo relativos a `ahora`. No toca almacenamiento: eso lo hace la app. */
export function sembrarDemo(ahora = new Date()) {
  const base = ahora.getTime();
  const imagenes = {};
  // El seguro del auto vence en tres semanas: así la demo muestra cómo avisa un vencimiento.
  const dia = (dias) => new Date(base + dias * DIA).toISOString().slice(0, 10);
  const vehiculos = VEHICULOS.map((v, i) => ({ ...v, vencimiento: dia(i === 0 ? 21 : 200) }));
  const usuario = { ...USUARIO_DEMO, contacto: { nombre: 'Martín Fernández (demo)', whatsapp: '' }, libretaVence: dia(400) };
  const ordenados = [...CASOS].sort((a, b) => b.dias - a.dias);

  const legajos = ordenados.map((c, i) => {
    const hecho = new Date(base - c.dias * DIA);
    const iso = (diasDespues) => new Date(Math.min(hecho.getTime() + diasDespues * DIA, base - 5 * 60 * 1000)).toISOString();
    const id = `leg_demo_${c.tipo}`;
    const categorias = FOTOS_POR_TIPO[c.tipo];
    // Si hay fotos de archivo para este tipo de caso, el legajo de ejemplo lleva esas (reales, con
    // licencia libre y su crédito). Si no, cae a la ilustración, que dice a la vista que no es una foto.
    const reales = c.fotos ? fotosPara(c.tipo).slice(0, c.fotos) : [];
    const evidencias = reales.length
      ? reales.map((f, n) => {
        const evId = `ev_demo_${c.tipo}_${n + 1}`;
        imagenes[evId] = { archivo: f.archivo, respaldo: ilustracion(f.categoria, c.tipo, n) };
        return { id: evId, categoria: f.categoria, nombre: f.archivo, tipoMime: 'image/jpeg', capturada: iso(0.01 + n * 0.002), lat: c.gps[0], lng: c.gps[1], demo: true, credito: credito(f), fuente: f.fuente };
      })
      : Array.from({ length: c.fotos }, (_, n) => {
        const categoria = categorias[n % categorias.length];
        const evId = `ev_demo_${c.tipo}_${n + 1}`;
        imagenes[evId] = { archivo: null, respaldo: ilustracion(categoria, c.tipo, n) };
        return { id: evId, categoria, nombre: `demo-${categoria}-${n + 1}.svg`, tipoMime: 'image/svg+xml', capturada: iso(0.01 + n * 0.002), lat: c.gps[0], lng: c.gps[1], demo: true };
      });
    const bitacora = [{ ts: iso(0), actor: 'sistema', accion: 'Legajo creado', detalle: TIPO_POR_ID[c.tipo].nombre }];
    if (evidencias.length) bitacora.push({ ts: iso(0.012), actor: 'cliente', accion: 'Evidencia agregada', detalle: `${evidencias.length} archivo(s)` });
    for (const [d, actor, accion, detalle] of c.eventos) bitacora.push({ ts: iso(d), actor, accion, detalle });
    bitacora.sort((a, b) => (a.ts < b.ts ? -1 : 1));

    const chat = (c.chat ?? []).map(([de, texto], n) => (texto.startsWith('kb:')
      ? { ts: iso(0.05 + n * 0.001), de, texto: '', kb: texto.slice(3) }
      : { ts: iso(0.05 + n * 0.001), de, texto }));

    const pasos = Object.fromEntries((c.pasos === 'todos' ? PASOS_TODOS : c.pasos).map((p) => [p, true]));
    const v = c.vehiculo === null ? null : { ...vehiculos[c.vehiculo] };
    return {
      id, numero: numeroLegajo(hecho.getFullYear(), i + 1), creado: iso(0), actualizado: bitacora.at(-1).ts,
      estado: c.estado, tipo: c.tipo,
      titular: { nombre: USUARIO_DEMO.nombre, email: USUARIO_DEMO.email, telefono: USUARIO_DEMO.telefono, ci: '' },
      vehiculo: v,
      hecho: {
        fecha: hecho.toISOString(), lugar: { texto: c.lugar, lat: c.gps[0], lng: c.gps[1], precision: 12 }, relato: c.relato,
        lesionados: c.lesionados, lesionadosDetalle: c.lesionadosDetalle ?? '',
        policia: c.policia ?? { intervino: null, seccional: '', novedad: '' },
        avisoAseguradora: { hecho: Boolean(c.aviso), fecha: c.aviso ? iso(0.3) : null, numero: '' },
      },
      terceros: c.terceros.map((t, n) => ({ id: `ter_demo_${c.tipo}_${n + 1}`, ...t })),
      testigos: c.testigos.map((t, n) => ({ id: `tes_demo_${c.tipo}_${n + 1}`, ...t })),
      evidencias, pasos, chat,
      notasExperto: (c.notas ?? []).map(([d, autor, texto]) => ({ ts: iso(d), autor, texto })),
      derivaciones: (c.derivaciones ?? []).map(([d, a, canal]) => ({ ts: iso(d), a, canal })),
      reclamo: c.reclamoDias != null ? { fecha: iso(c.reclamoDias), respondido: Boolean(c.reclamoRespondido) } : null,
      sello: null, sellarAlSembrar: Boolean(c.sellar), bitacora, demo: true,
    };
  });
  return { usuario, vehiculos, legajos, imagenes };
}
