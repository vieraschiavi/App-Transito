// Directorio de emergencias y aseguradoras de automóviles de Uruguay.
//
// Cada número se leyó el 19/12/2026 en el sitio oficial de la compañía (campo `fuente`) y la lista de
// compañías sale del registro del Banco Central (rama Vehículos + contratos SOA 2025).
// REGLA: acá no entra un teléfono de memoria. Si no se pudo confirmar, el campo va en null y la app
// muestra "consultá tu póliza". Un número viejo es peor que un campo vacío.
// `verificacion: 'indirecta'` = el sitio oficial no se pudo abrir y el dato coincide en el registro del
// BCU y en fuentes de terceros: la app lo muestra con esa advertencia.

export const FECHA_DIRECTORIO = '2026-12-19';

export const EMERGENCIAS = Object.freeze([
  { id: '911', nombre: 'Emergencia 911', telefono: '911', principal: true,
    para: 'Heridos, incendio, riesgo o cualquier siniestro: policía, bomberos y ambulancia desde un solo número. Se puede llamar desde un celular sin saldo.',
    sinSaldo: 'https://www.gub.uy/unidad-nacional-seguridad-vial/comunicacion/publicaciones/que-hacer-frente-un-siniestro-de-transito',
    fuente: 'https://www.gub.uy/ministerio-interior/tramites-y-servicios/servicios/emergencia-9-1-1' },
  { id: '105', nombre: 'SAME 105', telefono: '105',
    para: 'Emergencia médica de salud pública (ASSE). En un siniestro conviene llamar al 911, que despacha al SAME.',
    fuente: 'https://www.gub.uy/presidencia/comunicacion/noticias/same-105-centro-comando-unificado-911-accidentes-transito' },
  { id: '104', nombre: 'Bomberos', telefono: '104',
    para: 'Incendio del vehículo o personas atrapadas. Línea alternativa: el Ministerio del Interior publica el 911 como principal.',
    fuente: 'https://www.gub.uy/ministerio-interior/institucional/estructura-del-organismo/direccion-nacional-bomberos' },
  { id: '108', nombre: 'Policía Caminera', telefono: '108', aviso: 'Vigencia sin confirmar en fuentes actuales: si no conecta, 911.',
    para: 'Siniestros en rutas nacionales. Figura en el Plan Nacional de Numeración; el Ministerio hoy solo publica el 911.',
    fuente: 'https://www.gub.uy/ministerio-interior/tramites-y-servicios/servicios/destacamentos-policia-caminera' },
]);

// Asistencia en ruta que no depende del seguro de cada uno. Dato del folleto que Corporación Vial del
// Uruguay enlaza en su sitio (Servicios → Auxilio Mecánico). El folleto es viejo: se muestra con ese aviso.
export const EN_RUTA = Object.freeze([
  { id: 'cvu', nombre: 'Auxilio mecánico en ruta (CVU)', telefono: '*288',
    para: 'Gratis, las 24 horas, para autos en las rutas nacionales con peaje: mecánica ligera, rescate y traslado hasta la base más cercana. Se llama desde el celular. No cubre camiones ni ómnibus.',
    aviso: 'Si *288 no conecta, llamá al auxilio de tu seguro o al 911.',
    fuente: 'https://www.cvu.com.uy/Descargas/CVU-Folleto-Diptico-Auxilio-Mecanico.pdf' },
]);

export const ORGANISMOS = Object.freeze([
  { id: 'im_transito', nombre: 'Intendencia de Montevideo · Tránsito', telefono: '19504000', muestra: '1950 4000, opción 1',
    para: 'Solo Montevideo, todos los días de 7 a 20 h: inspectores, semáforos, vehículo que obstruye.',
    fuente: 'https://montevideo.gub.uy/areas-tematicas/movilidad/transito/centro-de-coordinacion-e-informacion-de-transito' },
  { id: 'unasev', nombre: 'UNASEV', telefono: '1508801', muestra: '150 8801',
    para: 'Unidad Nacional de Seguridad Vial. Consultas, lunes a viernes de 9 a 17 h. No es emergencia.',
    fuente: 'https://www.gub.uy/unidad-nacional-seguridad-vial/institucional/contacto' },
  { id: 'soa_especial', nombre: 'Coberturas especiales del SOA', telefono: '150', muestra: '150, internos 7504 o 7505',
    para: 'Lesiones causadas por un vehículo sin SOA, no identificado o hurtado: UNASEV asigna la aseguradora. Requiere parte policial.',
    enlace: 'https://www.gub.uy/tramites/reclamos-seguro-obligatorio-automoviles',
    fuente: 'https://www.gub.uy/tramites/reclamos-seguro-obligatorio-automoviles' },
  { id: 'unasev_guia', nombre: 'Qué hacer frente a un siniestro (UNASEV)', telefono: null,
    para: 'Recomendaciones oficiales para quien llega primero: revisar el lugar, llamar al 911 y atender sin exponerse.',
    enlace: 'https://www.gub.uy/unidad-nacional-seguridad-vial/comunicacion/publicaciones/que-hacer-frente-un-siniestro-de-transito',
    fuente: 'https://www.gub.uy/unidad-nacional-seguridad-vial/comunicacion/publicaciones/que-hacer-frente-un-siniestro-de-transito' },
  { id: 'sucive', nombre: 'SUCIVE · patente y multas', telefono: null,
    para: 'Consulta de deuda de patente, infracciones de tránsito y valor de la patente de un vehículo.',
    enlace: 'https://www.sucive.gub.uy/', fuente: 'https://www.sucive.gub.uy/' },
  { id: 'profesionales', nombre: 'Consulta de profesionales (Poder Judicial)', telefono: null,
    para: 'Verificá que un abogado o escribano esté habilitado, por nombre, cédula o matrícula.',
    enlace: 'https://profesionales.poderjudicial.gub.uy/tyj_dmz/servlet/consultaprofesionales',
    fuente: 'https://profesionales.poderjudicial.gub.uy/tyj_dmz/servlet/consultaprofesionales' },
]);

export const ASEGURADORAS = Object.freeze([
  { id: 'bse', nombre: 'Banco de Seguros del Estado', nombre_corto: 'BSE', alias: ['banco de seguros'],
    siniestros: { tel: '1994', muestra: '1994 · *1994 desde celular' }, auxilio: { tel: '1994', muestra: '1994 · 0800 1994' },
    general: { tel: '1998', muestra: '1998' }, whatsapp: { numero: '59898611998', nota: 'Canal general, no de denuncia' },
    web: 'https://www.bse.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'La denuncia es telefónica e inmediata al 1994; después se suben las fotos en denuncia.uy.',
    fuente: 'https://www.bse.com.uy/portal-comercial/siniestros/siniestro-vehiculos/' },
  { id: 'sura', nombre: 'Seguros SURA', nombre_corto: 'SURA', alias: [],
    siniestros: { tel: '08008120', muestra: '0800 8120' }, auxilio: { tel: '08008120', muestra: '0800 8120' },
    general: { tel: '26030000', muestra: '2603 0000' }, whatsapp: null,
    web: 'https://www.segurossura.com.uy/', denuncia_url: null, verificacion: 'indirecta',
    nota: 'Atención de siniestros y auxilio las 24 horas.',
    fuente: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2654' },
  { id: 'mapfre', nombre: 'MAPFRE Uruguay Seguros', nombre_corto: 'MAPFRE', alias: [],
    siniestros: { tel: '08007424', muestra: '0800 7424' }, auxilio: { tel: '08007424', muestra: '0800 7424' },
    general: { tel: '29155555', muestra: '2915 5555' }, whatsapp: { numero: '59893627373', nota: 'Consultas y gestiones' },
    web: 'https://www.mapfre.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'Asistencia, denuncias y asesoramiento de siniestros las 24 horas.',
    fuente: 'https://www.mapfre.com.uy/oficina-online/servicio-cliente-caso-siniestro/auto/' },
  { id: 'porto', nombre: 'Porto Seguro', nombre_corto: 'Porto Seguro', alias: ['porto'],
    siniestros: { tel: '24878616', muestra: '2487 8616 · *PORTO desde Antel' }, auxilio: { tel: '24878616', muestra: '2487 8616' },
    general: { tel: '27093333', muestra: '2709 3333' }, whatsapp: { numero: '59827093333', nota: 'Canal general' },
    web: 'https://www.portoseguro.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'Porto Asistencia 24 h: siniestro y auxilio mecánico en el mismo número.',
    fuente: 'https://www.portoseguro.com.uy/que-hacer-en-caso-de-siniestro1' },
  { id: 'sbi', nombre: 'SBI Seguros Uruguay', nombre_corto: 'SBI Seguros', alias: ['sbi'],
    siniestros: { tel: '08000724', muestra: '0800 0724' }, auxilio: { tel: '08000724', muestra: '0800 0724' },
    general: { tel: '29000330', muestra: '2900 0330' }, whatsapp: { numero: '59894724724', nota: 'Chatbot que también toma denuncias' },
    web: 'https://sbi.uy/', denuncia_url: 'https://sbi.uy/siniestros/', verificacion: 'directa',
    nota: 'Tiene formulario web de denuncia.',
    fuente: 'https://sbi.uy/siniestros/' },
  { id: 'sancor', nombre: 'Sancor Seguros', nombre_corto: 'Sancor Seguros', alias: ['sancor'],
    siniestros: { tel: '08008500', muestra: '0800 8500' }, auxilio: { tel: '08008500', muestra: '0800 8500' },
    general: { tel: '08002543', muestra: '0800 2543' }, whatsapp: { numero: '59893334000', nota: 'Canal general' },
    web: 'https://www.sancorseguros.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'Siniestro automotor las 24 horas, todo el año.',
    fuente: 'https://www.sancorseguros.com.uy/como-proceder-ante-un-siniestro/ct-23/' },
  { id: 'sancristobal', nombre: 'San Cristóbal Seguros', nombre_corto: 'San Cristóbal', alias: ['san cristobal'],
    siniestros: { tel: '08008831', muestra: '0800 8831', indirecta: true }, auxilio: { tel: '08008831', muestra: '0800 8831' },
    general: { tel: '29029999', muestra: '2902 9999' }, whatsapp: { numero: '59898029999', nota: 'Denuncia de siniestros por WhatsApp' },
    web: 'https://www.sancristobalseguros.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'La denuncia en línea es por WhatsApp. El 0800 8831 está confirmado como asistencia mecánica 24 h.',
    fuente: 'https://www.sancristobalseguros.com.uy/institucional/seguro-automotor/' },
  { id: 'berkley', nombre: 'Berkley International Seguros', nombre_corto: 'Berkley', alias: [],
    siniestros: { tel: '08008542', muestra: '0800 8542' }, auxilio: { tel: '08008542', muestra: '0800 8542' },
    general: { tel: '29166998', muestra: '2916 6998' }, whatsapp: null,
    web: 'https://www.berkley.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'Atención de siniestros las 24 horas. La denuncia escrita va en un formulario PDF.',
    fuente: 'https://www.berkley.com.uy/siniestros' },
  { id: 'surco', nombre: 'Surco Seguros', nombre_corto: 'Surco Seguros', alias: ['surco'],
    siniestros: { tel: '08001320', muestra: '0800 1320' }, auxilio: null,
    general: { tel: '27090089', muestra: '2709 0089' }, whatsapp: { numero: '59827090089', nota: 'Canal general' },
    web: 'https://www.surco.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'No publica un número de auxilio dentro de Uruguay: consultá tu póliza.',
    fuente: 'https://www.surco.com.uy/denunciar-siniestro.html' },
  { id: 'far', nombre: 'FAR Compañía de Seguros', nombre_corto: 'FAR Seguros', alias: ['far'],
    siniestros: { tel: '23544000', muestra: '2354 4000' }, auxilio: null,
    general: { tel: '22001931', muestra: '2200 1931' }, whatsapp: { numero: '59822001931', nota: 'Departamento comercial' },
    web: 'https://www.farseguros.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'El auxilio depende del servicio de asistencia que figure en tu póliza.',
    fuente: 'https://www.farseguros.com.uy/que-hacer-en-caso-de-un-siniestro/' },
  { id: 'barbuss', nombre: 'Barbuss Seguros (ex HDI Seguros)', nombre_corto: 'Barbuss (ex HDI)', alias: ['barbuss', 'hdi'],
    siniestros: { tel: '08002777', muestra: '0800 2777' }, auxilio: { tel: '08002777', muestra: '0800 2777' },
    general: { tel: '29160850', muestra: '2916 0850' }, whatsapp: null,
    web: 'https://webuy.barbussrisk.com.uy/', denuncia_url: null, verificacion: 'directa',
    nota: 'Es la ex HDI Seguros Uruguay (cambió de dueño en 2025). Asistencia las 24 horas.',
    fuente: 'https://webuy.barbussrisk.com.uy/que-hacer-en-caso-de-siniestros/' },
  { id: 'cutcsa', nombre: 'CUTCSA Seguros', nombre_corto: 'CUTCSA Seguros', alias: ['cutcsa'],
    siniestros: null, auxilio: null, general: null, whatsapp: null,
    web: null, denuncia_url: null, verificacion: 'directa',
    nota: 'Asegura casi exclusivamente ómnibus de CUTCSA. No publica teléfono de siniestros: si el otro vehículo era un ómnibus, anotá línea, número de coche y matrícula.',
    fuente: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2616' },
]);

export const ASEGURADORA_POR_ID = Object.freeze(Object.fromEntries(ASEGURADORAS.map((a) => [a.id, a])));

/**
 * Busca una aseguradora por el nombre que la persona escribió ("bse", "Banco de Seguros", "ex HDI").
 * Tiene que coincidir con el nombre, el nombre corto o un alias (entero, o como palabras completas
 * dentro de lo escrito: "seguro del BSE"). Un nombre genérico ("Seguros", "Uruguay") no es ninguna:
 * mostrar el teléfono de una aseguradora que no es la de la persona es peor que no mostrar nada.
 */
export function buscarAseguradora(texto) {
  const plano = (v) => String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
  const t = plano(texto);
  if (!t) return null;
  const dentro = ` ${t} `;
  return ASEGURADORAS.find((a) => [a.nombre, a.nombre_corto, ...a.alias].map(plano)
    .some((k) => k && (k === t || dentro.includes(` ${k} `)))) ?? null;
}
