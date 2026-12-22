// Base de conocimiento de Vera. Cada entrada es una respuesta corta, en rioplatense, con su fuente.
//
// REGLAS DE ESTE ARCHIVO
// 1. Solo entra un dato legal que se leyó en el texto oficial (IMPO / gub.uy / Poder Judicial) el
//    19/12/2026. Lo que no se pudo confirmar NO se afirma: se deriva al profesional.
// 2. `respuesta` es lo que se lee en pantalla; `voz` es lo que Vera dice (más corto, sin números de
//    artículo). El audio se pre-renderiza desde `voz`: si la cambiás, corré `npm run voz`.
// 3. Esto es orientación general. Ninguna entrada reemplaza la consulta con el abogado o el escribano.

const L18412 = 'https://www.impo.com.uy/bases/leyes/18412-2008';
const D381 = 'https://www.impo.com.uy/bases/decretos/381-2009';
const L18191 = 'https://www.impo.com.uy/bases/leyes/18191-2007';
const RNCV = 'https://www.impo.com.uy/bases/decretos-reglamento/118-1984';
const L19678 = 'https://www.impo.com.uy/bases/leyes/19678-2018';
const CP = 'https://www.impo.com.uy/bases/codigo-penal/9155-1933';
const CC = 'https://www.impo.com.uy/bases/codigo-civil/16603-1994';
const L18331 = 'https://www.impo.com.uy/bases/leyes/18331-2008';
const CAU = 'https://www.colegiodeabogados.org/codigo-de-etica';
const PJ = 'https://profesionales.poderjudicial.gub.uy/tyj_dmz/servlet/consultaprofesionales';

export const FECHA_VERIFICACION = '2026-12-19';

export const TEMAS = Object.freeze({
  momento: 'En el momento',
  seguro: 'Seguros y SOA',
  plazos: 'Plazos',
  reclamo: 'Reclamos y responsabilidad',
  casos: 'Según el caso',
  profesionales: 'Abogado y escribano',
  app: 'Sobre la app',
});

export const KB = Object.freeze([
  // ------------------------------------------------------------------ En el momento
  {
    id: 'emergencia_heridos', tema: 'momento', titulo: 'Hay personas heridas',
    claves: ['herido', 'heridos', 'herida', 'lesionado', 'lesionados', 'sangre', 'sangra', 'inconsciente', 'no respira', 'atrapado', 'ambulancia', 'desmayo', 'se desmayo', 'muerto', 'fallecio', 'grave', 'emergencia'],
    respuesta: `**Primero las personas. Llamá al 911 ahora.**

- No muevas a los heridos, salvo que corran un peligro inmediato (fuego, otro vehículo).
- No muevas los vehículos ni toques nada: con heridos o fallecidos hay que conservar todo como quedó.
- Poné balizas y, si podés, pedile a alguien que avise a los que vienen.
- Quedate en el lugar hasta que llegue la autoridad. Irse es incumplir un deber legal y puede ser delito de omisión de asistencia.
- Con víctimas, la espirometría es obligatoria para todos los involucrados.

Cuando estén atendidos, seguimos con las fotos y los datos.`,
    voz: 'Primero las personas. Llamá ya al nueve once. No muevas a los heridos salvo que corran peligro, y no muevas los vehículos: con lesionados hay que dejar todo como quedó. Poné las balizas y quedate en el lugar hasta que llegue la autoridad. Cuando estén atendidos, seguimos juntos con lo demás.',
    fuentes: [{ t: 'Ley 18.191, art. 43', u: `${L18191}/43` }, { t: 'Reglamento Nacional de Circulación Vial, art. 26.1', u: RNCV }, { t: 'Código Penal, art. 332', u: `${CP}/332` }],
    acciones: ['llamar_911'], sugerir: ['mover_vehiculos', 'alcohol', 'penal'],
  },
  {
    id: 'primeros_pasos', tema: 'momento', titulo: 'Qué hacer apenas chocás', general: true,
    claves: ['choque', 'choque recien', 'acabo de chocar', 'me chocaron', 'tuve un accidente', 'tuve un siniestro', 'que hago', 'que tengo que hacer', 'primeros pasos', 'accidente', 'siniestro', 'chocar', 'me la pusieron', 'me pegaron', 'me chocaron de atras', 'chocaron de atras', 'por alcance'],
    respuesta: `Respirá. Vamos en orden:

- **Detenete y quedate.** Balizas puestas; señalizá para que nadie más choque.
- **¿Hay heridos?** 911 primero. Con heridos no se mueve nada.
- **Avisá a la Policía** (911) y dales tus datos cuando lleguen.
- **Fotos antes de mover los autos:** panorámica, posición, daños, matrículas, señales.
- **Datos del otro:** nombre, cédula, teléfono, matrícula, aseguradora y póliza.
- **Testigos:** nombre y teléfono de quien haya visto.
- **No firmes nada ni reconozcas culpa** en la calle.
- **Avisá a tu aseguradora** enseguida: tenés 5 días corridos para la denuncia formal.

Si querés, tocá **Tuve un siniestro** y te voy guiando paso a paso mientras armo el legajo.`,
    voz: 'Respirá, vamos en orden. Detenete, poné las balizas y fijate si hay heridos: si los hay, nueve once antes que nada. Avisá a la policía. Antes de mover los autos, sacá fotos. Tomá los datos del otro conductor y de su seguro, y el teléfono de algún testigo. No firmes nada ni reconozcas culpa en la calle. Y avisá a tu aseguradora enseguida. Si tocás "Tuve un siniestro", te voy guiando paso a paso.',
    fuentes: [{ t: 'Ley 18.191, art. 43', u: `${L18191}/43` }, { t: 'Ley 19.678, art. 34', u: `${L19678}/34` }],
    acciones: ['iniciar_guia'], sugerir: ['fotos', 'datos_tercero', 'no_firmar', 'aviso_seguro'],
  },
  {
    id: 'mover_vehiculos', tema: 'momento', titulo: '¿Puedo mover el auto?',
    claves: ['mover', 'muevo', 'correr el auto', 'sacar el auto', 'mover el auto', 'mover los vehiculos', 'despejar', 'obstruye', 'obstaculiza', 'tranca el transito', 'dejar el auto', 'correrlo'],
    respuesta: `Depende de si hay lesionados:

- **Con heridos o fallecidos: no.** Hay que evitar todo cambio en el estado de las cosas y que se borren las huellas, salvo que el vehículo sea un peligro para la circulación.
- **Solo daños materiales:** los vehículos pueden quedar donde están el tiempo mínimo necesario. Sacá las fotos de la posición final desde los cuatro lados y recién ahí despejá la calzada.

Si tenés que moverlo por seguridad, marcá antes dónde quedó cada rueda con una foto.`,
    voz: 'Depende. Si hay heridos, no muevas nada: hay que conservar todo como quedó, salvo que el vehículo sea un peligro para los demás. Si son solo daños materiales, sacá primero las fotos de la posición final desde los cuatro lados, y recién ahí despejá la calle.',
    fuentes: [{ t: 'Reglamento Nacional de Circulación Vial, arts. 25.1 y 26.1', u: RNCV }],
    sugerir: ['fotos', 'balizas'],
  },
  {
    id: 'fotos', tema: 'momento', titulo: 'Qué fotos sacar',
    claves: ['foto', 'fotos', 'fotografia', 'sacar fotos', 'que fotos', 'filmar', 'video', 'grabar', 'imagenes', 'evidencia', 'pruebas', 'prueba'],
    respuesta: `Sacá de más: después no se puede volver atrás.

- **Panorámica** del lugar, de lejos, desde cada esquina.
- **Posición final** de los vehículos, antes de moverlos.
- **Daños** de tu vehículo y del otro, de cerca y de lejos.
- **Matrícula** del otro, que se lea entera.
- **Documentos del otro conductor:** licencia, libreta de propiedad y comprobante del seguro.
- **Entorno:** carteles de PARE o ceda el paso, semáforos, frenadas, pozos, obras, iluminación.
- **Lesiones visibles**, solo si la persona está de acuerdo.

En el legajo, cada foto queda con fecha, un sello de integridad y, si la sacás desde la app, la ubicación.`,
    voz: 'Sacá de más, que después no se puede volver atrás. Primero, una panorámica del lugar. Después, cómo quedaron los autos, antes de moverlos. Los daños, de cerca y de lejos. La matrícula del otro, su licencia, su libreta y el comprobante del seguro. Y el entorno: carteles, semáforos, frenadas o pozos. Cada foto queda guardada en el legajo con la fecha, y con la ubicación si la sacás desde la app.',
    fuentes: [],
    sugerir: ['datos_tercero', 'sello_integridad', 'escribano_acta'],
  },
  {
    id: 'datos_tercero', tema: 'momento', titulo: 'Qué datos tomar del otro conductor',
    claves: ['datos', 'datos del otro', 'que datos', 'pedir datos', 'otro conductor', 'intercambiar', 'matricula', 'cedula', 'licencia', 'libreta', 'poliza', 'no me quiere dar los datos', 'se niega'],
    respuesta: `Lo mínimo para poder reclamar después:

- **Nombre completo, cédula y teléfono** del conductor.
- **Matrícula, marca y modelo** del vehículo.
- **Dueño del vehículo**, si no es quien manejaba (figura en la libreta de propiedad).
- **Aseguradora y número de póliza.**
- Foto de la **licencia** y de la **libreta**.

Si no quiere darte los datos, no discutas: fotografiá la matrícula y el vehículo, llamá al 911 y esperá a la Policía. Ante la autoridad está obligado a identificarse.`,
    voz: 'Lo mínimo: nombre, cédula y teléfono del conductor; matrícula, marca y modelo del vehículo; quién es el dueño si no es el que manejaba; y la aseguradora con el número de póliza. Si no te quiere dar los datos, no discutas: sacale foto a la matrícula, llamá al nueve once y esperá a la policía.',
    fuentes: [{ t: 'Reglamento Nacional de Circulación Vial, art. 26.1', u: RNCV }],
    sugerir: ['fotos', 'testigos', 'sin_seguro_fuga'],
  },
  {
    id: 'testigos', tema: 'momento', titulo: 'Testigos',
    claves: ['testigo', 'testigos', 'alguien vio', 'vieron', 'vecino', 'camara', 'camaras', 'camara de seguridad', 'filmacion', 'comercio'],
    respuesta: `Un testigo que no conozcas vale mucho. Pedile **nombre y teléfono** antes de que se vaya, aunque sea a uno solo.

Mirá también si hay **cámaras** de comercios, edificios o de tránsito apuntando al cruce: anotá dónde están y pedí cuanto antes que guarden la filmación, porque muchas se borran en pocos días.`,
    voz: 'Un testigo que no conozcas vale mucho. Pedile nombre y teléfono antes de que se vaya. Y fijate si hay cámaras de comercios o edificios apuntando al cruce: anotá dónde están y pedí cuanto antes que guarden la filmación, porque muchas se borran en pocos días.',
    fuentes: [],
    sugerir: ['fotos', 'escribano_acta'],
  },
  {
    id: 'policia_denuncia', tema: 'momento', titulo: 'Policía y denuncia',
    claves: ['policia', 'denuncia', 'denunciar', 'parte policial', 'parte', 'comisaria', 'seccional', 'novedad', 'denuncia en linea', 'caminera', 'copia del parte', 'hacer la denuncia'],
    respuesta: `- **En el momento:** llamá al **911**. El conductor involucrado tiene que dar aviso inmediato a la autoridad policial e identificarse.
- **Si no vino nadie:** hacé la denuncia en la **seccional** de la zona cuanto antes. Pedí el número de novedad y anotalo en el legajo.
- **Denuncia en línea:** el servicio del Ministerio del Interior no incluye siniestros de tránsito; hay que ir por 911 o seccional.
- **Copia del parte en rutas nacionales:** la entrega Policía Caminera, sin costo. Si hubo lesionados o fallecidos, se tramita a través de la Fiscalía.

El parte policial es uno de los documentos mínimos que pide la aseguradora para un reclamo por SOA.`,
    voz: 'En el momento, llamá al nueve once. Si no vino nadie, hacé la denuncia cuanto antes en la seccional de la zona. Y pedí el número de novedad, para anotarlo en el legajo. La denuncia en línea no sirve para siniestros de tránsito. El parte policial es uno de los documentos que te va a pedir la aseguradora.',
    fuentes: [{ t: 'Reglamento Nacional de Circulación Vial, art. 26.1 c', u: RNCV }, { t: 'Trámite: copia de partes de siniestros', u: 'https://www.gub.uy/tramites/copia-partes-siniestros' }, { t: 'Ministerio del Interior: denuncia en línea', u: 'https://www.gub.uy/ministerio-interior/tramites-y-servicios/servicios/denuncia-linea' }],
    sugerir: ['soa_reclamo', 'aviso_seguro'],
  },
  {
    id: 'no_firmar', tema: 'momento', titulo: 'No firmes nada en la calle',
    claves: ['firmar', 'firme', 'firmo', 'cesion', 'ceder', 'acuerdo', 'arreglo', 'arreglar', 'arreglamos', 'gestor', 'me ofrecen', 'se acerco un abogado', 'abogado en la calle', 'me abordaron', 'tarjeta', 'reconocer', 'culpa mia', 'fue mi culpa', 'pedir perdon', 'me escribieron', 'mensaje', 'poder'],
    respuesta: `**En el lugar no se firma nada.** Ni cesiones de derechos, ni poderes, ni "acuerdos" a mano alzada.

- **No reconozcas responsabilidad.** Si tenés seguro, la ley te prohíbe comprometer tu responsabilidad o transar sin el consentimiento escrito de tu aseguradora.
- **Desconfiá de quien aparece solo** en el lugar, en la emergencia o por mensajes: dirigirse a víctimas de accidentes para captarlas es una falta ética para un abogado.
- **Verificá la matrícula** de cualquier profesional en la Consulta de Profesionales del Poder Judicial.
- **Honorarios por escrito y antes de empezar.** Si es "a resultado", pedí que diga el porcentaje.

Contá los hechos como fueron, sin opinar sobre quién tuvo la culpa. Eso se resuelve después, con las pruebas.`,
    voz: 'En el lugar no se firma nada: ni cesiones, ni poderes, ni acuerdos apurados. Tampoco reconozcas culpa: si tenés seguro, no podés comprometer tu responsabilidad sin el consentimiento escrito de tu aseguradora. Desconfiá de quien aparece solo en el lugar o por mensajes ofreciéndote llevar el caso. Verificá siempre la matrícula del profesional, y pedí los honorarios por escrito antes de empezar.',
    fuentes: [{ t: 'Ley 19.678, art. 59', u: `${L19678}/59` }, { t: 'Código de Ética del Colegio de Abogados, 3.15.2.3', u: CAU }, { t: 'Ley 15.750, art. 144', u: 'https://www.impo.com.uy/bases/leyes/15750-1985/144' }, { t: 'Poder Judicial: consulta de profesionales', u: PJ }],
    sugerir: ['honorarios', 'oferta', 'abogado_cuando'],
  },
  {
    id: 'balizas', tema: 'momento', titulo: 'Señalizar el lugar',
    claves: ['baliza', 'balizas', 'triangulo', 'señalizar', 'senalizar', 'chaleco', 'luces de emergencia', 'de noche', 'ruta'],
    respuesta: `- Prendé las **luces de emergencia**.
- Colocá las **balizas**: a **50 metros** en carreteras y caminos, a **15 metros** en zona urbana.
- Llevar balizas es obligatorio, y el vehículo debe tener un maletín con dos chalecos reflectivos: si los tenés, ponételo antes de bajar, sobre todo de noche o en ruta.
- Parate fuera de la calzada, del lado contrario al tránsito.`,
    voz: 'Prendé las luces de emergencia y poné las balizas: a cincuenta metros en ruta, a quince en ciudad. Si tenés chaleco reflectivo, ponételo antes de bajar, sobre todo de noche. Y esperá parado fuera de la calzada.',
    fuentes: [{ t: 'Ley 18.191, art. 29 E', u: `${L18191}/29` }, { t: 'Reglamento Nacional de Circulación Vial, art. 7.23', u: RNCV }, { t: 'Decreto 81/014, art. 63', u: 'https://www.impo.com.uy/bases/decretos-reglamento/81-2014' }],
    sugerir: ['mover_vehiculos', 'documentos'],
  },
  {
    id: 'auxilio_ruta', tema: 'momento', titulo: 'Grúa y auxilio: a quién llamar',
    claves: ['grua', 'auxilio', 'auxilio mecanico', 'remolque', 'remolcar', 'no arranca', 'no anda', 'no puede circular', 'quede tirado', 'quede en la ruta', 'tirado en la ruta', 'cvu', '288', 'peaje', 'traslado del auto', 'llevar el auto'],
    respuesta: `Si el vehículo no puede seguir:

- **Tu seguro**: casi todas las pólizas incluyen auxilio y grúa. En la app lo tenés en **Emergencia → Tu seguro**, con el teléfono de tu aseguradora.
- **En una ruta nacional con peaje**: Corporación Vial del Uruguay tiene **auxilio mecánico gratuito** para autos, las 24 horas, llamando al ***288** desde el celular. Incluye mecánica ligera, rescate del vehículo accidentado y traslado hasta la base más cercana. No cubre camiones ni ómnibus.
- **Si hay heridos o el vehículo es un peligro** en la calzada: primero el **911**.

Antes de que se lleven el vehículo, **sacale fotos** donde quedó y anotá a dónde lo trasladan.`,
    voz: 'Si el vehículo no puede seguir, llamá al auxilio de tu seguro: lo tenés en Emergencia, con su teléfono. Si estás en una ruta nacional con peaje, hay auxilio mecánico gratuito para autos llamando al asterisco dos ocho ocho desde el celular. Y antes de que se lo lleven, sacale fotos donde quedó y anotá a dónde lo trasladan.',
    fuentes: [{ t: 'Corporación Vial del Uruguay: auxilio mecánico', u: 'https://www.cvu.com.uy/Descargas/CVU-Folleto-Diptico-Auxilio-Mecanico.pdf' }],
    sugerir: ['fotos', 'aviso_seguro'],
  },
  {
    id: 'deberes', tema: 'momento', titulo: 'Tus deberes legales en un siniestro',
    claves: ['obligacion', 'obligaciones', 'deber', 'deberes', 'me puedo ir', 'irme', 'me fui', 'me asuste', 'retirarme', 'quedarme', 'tengo que esperar', 'abandonar', 'obligado'],
    respuesta: `Si estás involucrado en un siniestro, la ley te obliga a:

- **Detenerte en el acto** y permanecer en el lugar hasta que llegue la autoridad.
- **Socorrer** a las personas lesionadas.
- **Señalizar** para evitar otros siniestros.
- **No alterar** las evidencias.
- **Dar aviso** y denunciar el hecho ante la autoridad.

Si te fuiste del lugar, no lo dejes pasar: hablá hoy mismo con el abogado antes de hacer cualquier otra cosa.`,
    voz: 'Si estás involucrado, la ley te obliga a varias cosas. A detenerte, y quedarte hasta que llegue la autoridad. A socorrer a los lesionados. A señalizar. A no alterar las evidencias. Y a denunciar el hecho. Si te fuiste del lugar, no lo dejes pasar: hablá hoy mismo con el abogado.',
    fuentes: [{ t: 'Ley 18.191, art. 43', u: `${L18191}/43` }],
    derivar: 'abogado', sugerir: ['penal', 'emergencia_heridos'],
  },
  {
    id: 'alcohol', tema: 'momento', titulo: 'Alcohol y espirometría',
    claves: ['alcohol', 'espirometria', 'alcoholemia', 'soplar', 'tome', 'tomado', 'tomo', 'borracho', 'negarme', 'me niego', 'drogas', 'cerveza', 'vino', 'cero'],
    respuesta: `- En Uruguay rige **alcohol cero**: no se puede conducir con más de 0,0 gramos de alcohol por litro de sangre.
- **Negarte a la espirometría** tiene consecuencias propias: retención de la licencia, multa de hasta 100 UR, inhabilitación de seis meses a un año, y la negativa se toma como presunción de culpabilidad.
- En siniestros **con víctimas**, el examen es obligatorio para todos los involucrados.
- Con alcohol, la aseguradora le paga a la víctima pero después puede **reclamar lo pagado** al propietario o al tomador del seguro.

Si el otro conductor parece alcoholizado, decíselo a la Policía y pedí que quede en el parte.`,
    voz: 'En Uruguay rige alcohol cero. Negarte a la espirometría tiene sus propias consecuencias: te retienen la licencia, hay multa, inhabilitación, y la negativa se toma como presunción de culpabilidad. Si hay víctimas, el examen es obligatorio para todos. Y si el otro conductor parece alcoholizado, decíselo a la policía y pedí que quede en el parte.',
    fuentes: [{ t: 'Ley 18.191, arts. 45, 46 y 48', u: `${L18191}/45` }, { t: 'Decreto 381/009, art. 11', u: D381 }],
    sugerir: ['penal', 'abogado_cuando'],
  },
  {
    id: 'documentos', tema: 'momento', titulo: 'Documentos que tenés que llevar',
    claves: ['documentos', 'papeles', 'que tengo que llevar', 'libreta de conducir', 'certificado', 'comprobante', 'no tengo la libreta', 'vencida', 'empadronamiento'],
    respuesta: `Siempre en el vehículo:

- **Licencia de conducir** vigente.
- **Libreta de propiedad** o documento de empadronamiento.
- **Certificado del SOA** (o de tu seguro que lo incluye).
- **Balizas** y el maletín con dos chalecos reflectivos.

Cargá tu vehículo y tu seguro en **Mis vehículos**: en un siniestro ya quedan anotados en el legajo.`,
    voz: 'Siempre en el vehículo: la licencia de conducir vigente, la libreta de propiedad y el certificado del seguro obligatorio. Además, las balizas y los chalecos reflectivos. Si cargás tu vehículo y tu seguro en la app, en un siniestro ya quedan anotados en el legajo.',
    fuentes: [{ t: 'Ley 18.191, art. 26.1', u: `${L18191}/26` }, { t: 'Decreto 381/009, art. 9', u: D381 }],
    sugerir: ['multa_sin_soa', 'balizas'],
  },

  // ------------------------------------------------------------------ Seguros y SOA
  {
    id: 'soa_que_es', tema: 'seguro', titulo: 'Qué cubre el SOA',
    claves: ['soa', 'seguro obligatorio', 'que cubre', 'cubre', 'cobertura', 'obligatorio', 'tope', 'limite', 'unidades indexadas', 'cuanto cubre', '18412'],
    respuesta: `El **Seguro Obligatorio de Automotores (SOA)** cubre los daños **a las personas**: lesiones o muerte de **terceros**.

- **No cubre daños materiales** (chapa, pintura, objetos).
- El límite es de **250.000 Unidades Indexadas por vehículo y por accidente**. Si hay varios damnificados, se reparte en proporción.
- Cobrar por el SOA **no te impide reclamar más** por la vía civil si el daño fue mayor.`,
    voz: 'El seguro obligatorio, el SOA, cubre los daños a las personas: lesiones o muerte de terceros. No cubre chapa ni daños materiales. Tiene un tope de doscientas cincuenta mil unidades indexadas por vehículo y por accidente. Y cobrar por el SOA no te impide reclamar más por la vía civil si el daño fue mayor.',
    fuentes: [{ t: 'Ley 18.412, arts. 2, 8 y 24', u: `${L18412}/8` }],
    sugerir: ['soa_reclamo', 'soa_excluidos', 'danos_materiales'],
  },
  {
    id: 'soa_excluidos', tema: 'seguro', titulo: 'Quiénes no cobran por el SOA',
    claves: ['excluido', 'excluidos', 'no cubre', 'no me cubre', 'conductor cobra', 'yo manejaba', 'familiar', 'conyuge', 'acompañante', 'acompanante', 'me cubre a mi'],
    respuesta: `El SOA es para **terceros**. No están cubiertos por el SOA del propio vehículo, entre otros:

- El **propietario**, el **tomador** del seguro y el **conductor**, y sus cónyuges o concubinos y familiares cercanos.
- Los **dependientes** que tengan otro seguro por ese riesgo, y los pasajeros de transporte pago que ya tienen otra cobertura.
- Los ocupantes de un vehículo **hurtado**.
- La víctima que provocó el hecho a propósito.

Si manejabas vos y te lesionaste, tu reclamo va contra el seguro **del otro vehículo** (si fue responsable) o por tu propia póliza si incluye accidentes personales. El detalle lo ve el abogado.`,
    voz: 'El SOA es para terceros. No cobran por el seguro del propio vehículo ni el dueño, ni el que contrató el seguro, ni el conductor, ni sus familiares cercanos. Si manejabas vos y te lesionaste, tu reclamo va contra el seguro del otro vehículo, si fue el responsable. El detalle lo ve el abogado.',
    fuentes: [{ t: 'Ley 18.412, art. 6', u: `${L18412}/6` }],
    derivar: 'abogado', sugerir: ['soa_reclamo', 'pasajero'],
  },
  {
    id: 'soa_reclamo', tema: 'seguro', titulo: 'Cómo se reclama por el SOA',
    claves: ['reclamo soa', 'reclamar', 'reclamar al seguro', 'como reclamo', 'cobrar el soa', 'cobrar', 'indemnizacion', 'me lesione', 'lesiones', 'tramite', 'documentacion', 'accion directa', 'treinta dias', '30 dias habiles'],
    respuesta: `Si resultaste lesionado como tercero:

- Reclamás **directamente a la aseguradora del vehículo que causó el daño**: la ley te da acción directa contra ella.
- **Documentación mínima:** parte policial, certificados médicos y una declaración jurada.
- La aseguradora tiene **30 días hábiles** para responder, contados desde que recibe esa documentación.
- Si no responde o rechaza, queda la **vía judicial**.
- La aseguradora no puede oponerte los problemas que tenga con su propio cliente.

**Plazo: 2 años** desde el siniestro. No lo dejes para el final.`,
    voz: 'Si te lesionaste como tercero, reclamás directo a la aseguradora del vehículo que causó el daño. Te van a pedir el parte policial, los certificados médicos y una declaración jurada. Desde que reciben eso, tienen treinta días hábiles para responder. Si rechazan o no contestan, queda la vía judicial. Tenés dos años desde el siniestro: no lo dejes para el final.',
    fuentes: [{ t: 'Ley 18.412, arts. 12, 13, 14 y 15', u: `${L18412}/12` }, { t: 'Decreto 381/009, art. 10', u: D381 }],
    derivar: 'abogado', sugerir: ['plazos', 'atencion_medica', 'sin_seguro_fuga'],
  },
  {
    id: 'sin_seguro_fuga', tema: 'seguro', titulo: 'El otro no tiene seguro, se fugó o el auto era robado',
    claves: ['sin seguro', 'no tiene seguro', 'no tenia seguro', 'se fugo', 'fuga', 'se escapo', 'se fue', 'se dio a la fuga', 'no identificado', 'no se quien fue', 'auto robado', 'hurtado', 'unasev', 'cobertura especial'],
    respuesta: `Si hay **lesionados**, no quedan sin cobertura. Para el vehículo **no identificado, sin SOA o hurtado** existe una **cobertura especial**:

- La **UNASEV** asigna una aseguradora, y es a ella a quien se le presenta el reclamo (y, si hace falta, la demanda).
- El trámite se inicia en línea en gub.uy: "Reclamos por Seguro Obligatorio de Automóviles".

Para los **daños materiales** no hay cobertura especial: se reclama al responsable si se lo identifica, o por tu propio seguro según lo que tengas contratado.

Mientras tanto: denuncia policial, todas las fotos, testigos, y anotá cualquier dato del vehículo (color, modelo, parte de la matrícula, hacia dónde se fue).`,
    voz: 'Si hay lesionados, no quedan sin cobertura. Cuando el vehículo no se identifica, no tiene seguro o era robado, existe una cobertura especial: la UNASEV asigna una aseguradora y a esa se le reclama. Para los daños materiales no hay cobertura especial. Mientras tanto: denuncia policial, fotos, testigos, y anotá cualquier dato del vehículo que recuerdes.',
    fuentes: [{ t: 'Ley 18.412, art. 22', u: `${L18412}/22` }, { t: 'Trámite: reclamos SOA', u: 'https://www.gub.uy/tramites/reclamos-seguro-obligatorio-automoviles' }],
    derivar: 'abogado', sugerir: ['policia_denuncia', 'testigos', 'danos_materiales'],
  },
  {
    id: 'aviso_seguro', tema: 'seguro', titulo: 'Avisar a tu aseguradora',
    claves: ['avisar al seguro', 'aviso', 'avisar', 'denunciar al seguro', 'mi seguro', 'mi aseguradora', 'llamar al seguro', 'cuanto tiempo tengo', 'cinco dias', '5 dias', 'denuncia de siniestro', 'parte del siniestro'],
    respuesta: `**Avisá enseguida** y formalizá la denuncia dentro de los **5 días corridos** desde el siniestro (o desde que te enteraste), salvo que tu póliza te dé un plazo mayor.

- En **15 días corridos** tenés que entregar por escrito la información y documentación que te pidan.
- Si no denunciás en plazo, podés **perder el derecho a la indemnización**.
- No repares ni cambies nada de lo dañado hasta que la aseguradora lo inspeccione.

Los teléfonos de siniestros están en **Directorio**. Cuando avises, marcálo en el legajo con el número de siniestro que te den.`,
    voz: 'Avisá a tu aseguradora enseguida y formalizá la denuncia dentro de los cinco días corridos, salvo que tu póliza te dé más plazo. Después tenés quince días para entregar la documentación. Si no denunciás a tiempo, podés perder la indemnización. Y no repares nada hasta que lo inspeccionen. Los teléfonos de siniestros los tenés en el directorio.',
    fuentes: [{ t: 'Ley 19.678, arts. 34, 36 y 48', u: `${L19678}/34` }],
    acciones: ['abrir_directorio'], sugerir: ['respuesta_aseguradora', 'reparar', 'plazos'],
  },
  {
    id: 'respuesta_aseguradora', tema: 'seguro', titulo: 'Cuánto demora tu aseguradora en responder',
    claves: ['no me contestan', 'cuando me paga', 'cuando paga', 'me paga mi seguro', 'no responde', 'demora', 'cuanto demora', 'cuando pagan', 'rechazo', 'me rechazaron', 'rechazaron', 'silencio', 'no me pagan', 'sesenta dias'],
    respuesta: `Frente a **tu propia aseguradora** (contrato de seguro):

- Tiene **30 días corridos** para aceptar o rechazar el siniestro. **Si no dice nada, se tiene por aceptado.**
- Una vez aceptado, paga dentro de **60 días corridos**.
- Si rechaza, pedí el rechazo **por escrito y con el motivo**: desde ahí corre el plazo de 2 años para reclamarle.

Ojo, no es el mismo plazo que el del SOA: ahí son 30 días **hábiles** y quien reclama es la víctima.`,
    voz: 'Tu propia aseguradora tiene treinta días corridos para aceptar o rechazar. Si no dice nada, se tiene por aceptado. Y una vez aceptado, paga dentro de sesenta días. Si te rechazan, pedilo por escrito y con el motivo, porque desde ahí corren dos años para reclamarle.',
    fuentes: [{ t: 'Ley 19.678, arts. 35, 39, 50 y 51', u: `${L19678}/35` }],
    derivar: 'abogado', sugerir: ['plazos', 'oferta'],
  },
  {
    id: 'reparar', tema: 'seguro', titulo: '¿Puedo arreglar el auto ya?',
    claves: ['reparar', 'arreglar el auto', 'taller', 'chapista', 'presupuesto', 'arreglo el auto', 'mandar al taller', 'inspeccion', 'perito', 'peritaje'],
    respuesta: `**Todavía no.** Si vas a reclamar a un seguro, no remuevas ni cambies lo dañado hasta que lo inspeccionen: es un deber del asegurado, y además el auto es tu mejor prueba.

Antes de reparar:
- Fotos completas de todos los daños.
- Dos o tres **presupuestos** por escrito.
- Si el otro o su aseguradora discuten los daños, un **acta notarial de constatación** deja fijado el estado del vehículo antes de tocarlo.

Tu deber sí es evitar que el daño se agrave (por ejemplo, tapar un vidrio roto).`,
    voz: 'Todavía no. Si vas a reclamar a un seguro, no cambies nada de lo dañado hasta que lo inspeccionen: el auto es tu mejor prueba. Antes de reparar, sacá fotos completas y pedí dos o tres presupuestos por escrito. Y si te discuten los daños, un acta del escribano deja fijado cómo estaba el vehículo antes de tocarlo.',
    fuentes: [{ t: 'Ley 19.678, art. 33', u: `${L19678}/33` }],
    derivar: 'escribano', sugerir: ['escribano_acta', 'danos_materiales'],
  },
  {
    id: 'multa_sin_soa', tema: 'seguro', titulo: 'Circular sin SOA',
    claves: ['sin soa', 'no tengo seguro', 'no tengo soa', 'se me vencio el seguro', 'seguro vencido', 'multa', 'me secuestran', 'secuestro'],
    respuesta: `Circular sin SOA se sanciona con una **multa equivalente a dos veces el costo promedio del SOA** en el mercado, y puede llevar al **secuestro del vehículo**.

Y si causás un siniestro sin seguro, los daños que provoques los respondés vos, con tu patrimonio.`,
    voz: 'Circular sin seguro obligatorio tiene multa, y te pueden secuestrar el vehículo. Y si causás un siniestro sin seguro, los daños que provoques los respondés vos, con tu patrimonio.',
    fuentes: [{ t: 'Ley 18.412, art. 25', u: `${L18412}/25` }],
    sugerir: ['soa_que_es', 'sin_seguro_fuga'],
  },

  // ------------------------------------------------------------------ Plazos
  {
    id: 'plazos', tema: 'plazos', titulo: 'Plazos para reclamar',
    claves: ['plazo', 'plazos', 'prescripcion', 'prescribe', 'vence', 'vencimiento', 'cuanto tiempo', 'hasta cuando', 'dos años', 'cuatro años', '2 años', '4 años', 'tiempo para reclamar', 'ya paso mucho', 'hace un año', 'se me paso'],
    respuesta: `Son varios, y se cuentan distinto:

- **Aviso a tu aseguradora:** inmediato, y denuncia formal en **5 días corridos**.
- **Reclamo por SOA** (lesiones o muerte): **2 años** desde el siniestro.
- **Reclamo civil** por todos los daños contra el responsable: **4 años** desde el hecho.
- **Reclamo contra tu propia aseguradora** por el contrato: **2 años**, desde que aceptó o rechazó (o desde que venció su plazo para contestar).

En cada legajo te muestro estas fechas calculadas. Son una referencia general: el encuadre exacto de tu caso lo confirma el abogado, y conviene no acercarse al límite.`,
    voz: 'Son varios, y se cuentan distinto. A tu aseguradora, aviso inmediato y denuncia en cinco días. El reclamo por el SOA, por lesiones, dos años desde el siniestro. El reclamo civil contra el responsable, cuatro años. Y contra tu propia aseguradora, dos años desde que aceptó o rechazó. En cada legajo te muestro las fechas calculadas, pero el encuadre exacto lo confirma el abogado.',
    fuentes: [{ t: 'Ley 18.412, art. 14', u: `${L18412}/14` }, { t: 'Código Civil, art. 1332', u: `${CC}/1332` }, { t: 'Ley 19.678, arts. 34, 50 y 51', u: `${L19678}/50` }],
    derivar: 'abogado', sugerir: ['aviso_seguro', 'soa_reclamo', 'danos_materiales'],
  },

  // ------------------------------------------------------------------ Reclamos y responsabilidad
  {
    id: 'danos_materiales', tema: 'reclamo', titulo: 'Quién paga los daños del auto',
    claves: ['daños materiales', 'danos materiales', 'chapa', 'quien paga', 'quien me paga', 'pagar el arreglo', 'arreglo', 'daños del auto', 'danos', 'rompio', 'destrozo', 'destruccion total', 'auto roto'],
    respuesta: `El SOA **no** cubre daños materiales. Las vías son:

- **Contra el responsable.** Quien causa un daño por culpa o negligencia está obligado a repararlo, y también responde por las cosas que tiene a su cuidado. Tenés **4 años**.
- **Su seguro de responsabilidad civil**, si tiene. Atención: fuera del SOA, el tercero no tiene acción directa contra la aseguradora; el reclamo es contra el responsable, y su aseguradora interviene por él.
- **Tu propio seguro**, si tu cobertura incluye daños propios, con la franquicia que tenga tu póliza.

Qué camino conviene depende de las coberturas de ambos y de las pruebas: es la primera consulta para el abogado.`,
    voz: 'El seguro obligatorio no cubre los daños del auto. Las vías son tres: reclamarle al responsable, que tiene la obligación de reparar el daño, con un plazo de cuatro años; su seguro de responsabilidad civil, si lo tiene; o tu propio seguro, si tu cobertura incluye daños propios. Cuál conviene depende de las coberturas y de las pruebas: es la primera consulta para el abogado.',
    fuentes: [{ t: 'Código Civil, arts. 1319, 1324 y 1332', u: `${CC}/1319` }, { t: 'Ley 19.678, art. 75', u: `${L19678}/75` }],
    derivar: 'abogado', sugerir: ['reparar', 'plazos', 'culpa'],
  },
  {
    id: 'culpa', tema: 'reclamo', titulo: 'Quién tuvo la culpa',
    claves: ['culpa', 'culpable', 'responsable', 'quien tiene razon', 'tenia preferencia', 'preferencia', 'prioridad', 'venia por la derecha', 'pare', 'semaforo en rojo', 'se cruzo', 'tengo razon', 'de quien es la culpa'],
    respuesta: `Eso no lo puedo decidir yo, ni conviene discutirlo en la calle. La responsabilidad se define con **pruebas**: posición de los vehículos, puntos de impacto, señalización, testigos, cámaras y el parte policial.

Lo que sí podés hacer ahora es **juntar todo eso** y contar los hechos tal como fueron, sin calificarlos. Con el legajo completo, el abogado te dice cómo se ve tu caso.`,
    voz: 'Eso no lo puedo decidir yo, ni conviene discutirlo en la calle. La responsabilidad se define con pruebas: la posición de los vehículos, los puntos de impacto, la señalización, los testigos y el parte policial. Lo que sí podés hacer ahora es juntar todo eso. Con el legajo completo, el abogado te dice cómo se ve tu caso.',
    fuentes: [{ t: 'Código Civil, art. 1319', u: `${CC}/1319` }],
    derivar: 'abogado', sugerir: ['fotos', 'testigos', 'no_firmar'],
  },
  {
    id: 'monto', tema: 'reclamo', titulo: 'Cuánto me corresponde',
    claves: ['cuanto me corresponde', 'cuanto puedo cobrar', 'cuanto vale', 'cuanta plata', 'monto', 'cuanto me dan', 'cuanto pagan', 'valor del reclamo', 'lucro cesante', 'daño moral', 'dano moral'],
    respuesta: `No te voy a tirar un número: sería inventarlo. El monto depende de las lesiones y su evolución, los gastos médicos, los días sin trabajar, los daños materiales y las pruebas que haya.

Lo que sí es fijo: el SOA tiene un tope de **250.000 UI por vehículo y por accidente**, y cobrar por el SOA no te impide reclamar la diferencia por la vía civil.

Guardá **todos los comprobantes** (médicos, farmacia, traslados, taller, recibos de sueldo): sin papeles no hay monto.`,
    voz: 'No te voy a tirar un número, porque sería inventarlo. El monto depende de las lesiones, los gastos médicos, los días sin trabajar, los daños y las pruebas. Lo que sí es fijo es el tope del SOA, y que cobrarlo no te impide reclamar la diferencia. Guardá todos los comprobantes: sin papeles no hay monto.',
    fuentes: [{ t: 'Ley 18.412, arts. 8 y 24', u: `${L18412}/8` }],
    derivar: 'abogado', sugerir: ['atencion_medica', 'oferta'],
  },
  {
    id: 'oferta', tema: 'reclamo', titulo: 'Me ofrecieron un arreglo o una suma',
    claves: ['oferta', 'me ofrecieron', 'ofrecen plata', 'me ofrecen plata', 'me ofrece plata', 'ofrecio plata', 'arreglar por afuera', 'sin seguro de por medio', 'arreglo extrajudicial', 'finiquito', 'transaccion', 'transar', 'me quieren pagar', 'aceptar', 'acepto', 'conviene aceptar', 'recibo', 'conformidad'],
    respuesta: `Antes de aceptar o firmar un recibo, **frená**:

- Un finiquito o una transacción normalmente **cierra el reclamo**: después no podés pedir más, aunque la lesión empeore.
- Si sos asegurado, no podés transar sin el **consentimiento escrito** de tu aseguradora.
- No hay apuro real: tenés plazos de años, no de horas.

Mandale la oferta por escrito al abogado antes de contestar. Y si se llega a un acuerdo, conviene que las firmas queden **certificadas por escribano**.`,
    voz: 'Antes de aceptar o firmar un recibo, frená. Un finiquito normalmente cierra el reclamo: después no podés pedir más, aunque la lesión empeore. No hay apuro real: tenés plazos de años, no de horas. Mandale la oferta por escrito al abogado antes de contestar.',
    fuentes: [{ t: 'Ley 19.678, art. 59', u: `${L19678}/59` }],
    derivar: 'abogado', sugerir: ['no_firmar', 'monto', 'escribano_otros'],
  },
  {
    id: 'atencion_medica', tema: 'reclamo', titulo: 'Atención médica y comprobantes',
    claves: ['medico', 'me duele', 'dolor', 'cuello', 'latigazo', 'emergencia movil', 'mutualista', 'certificado medico', 'historia clinica', 'me siento bien', 'golpe', 'moretones', 'recetas', 'control'],
    respuesta: `Hacete ver **hoy**, aunque te sientas bien: hay lesiones que aparecen a las horas, y sin constancia médica cercana al hecho es difícil vincularlas después.

- Decí que fue un **siniestro de tránsito**, para que quede en la historia clínica.
- Pedí **certificado médico** y guardá recetas, boletas de farmacia, estudios y traslados.
- Los certificados médicos son parte de la documentación mínima del reclamo por SOA.

Si el dolor es fuerte, hay mareos, hormigueo o pérdida de conocimiento: emergencia ya, 911 o tu emergencia móvil.`,
    voz: 'Hacete ver hoy, aunque te sientas bien: hay lesiones que aparecen a las horas. Decí que fue un siniestro de tránsito, para que quede en la historia clínica, y guardá certificados, recetas y boletas. Si el dolor es fuerte, hay mareos u hormigueo, andá a la emergencia ya.',
    fuentes: [{ t: 'Decreto 381/009, art. 10', u: D381 }],
    sugerir: ['soa_reclamo', 'monto'],
  },
  {
    id: 'penal', tema: 'reclamo', titulo: 'Consecuencias penales',
    claves: ['penal', 'preso', 'carcel', 'delito', 'fiscalia', 'fiscal', 'me citaron', 'citacion', 'imputado', 'homicidio', 'lesiones culposas', 'omision de asistencia', 'antecedentes', 'formalizar', 'declarar'],
    respuesta: `Un siniestro con lesionados o fallecidos puede tener una investigación penal además del reclamo económico:

- **Lesiones culposas** y **homicidio culposo** (este último, de seis meses de prisión a ocho años de penitenciaría).
- **Omisión de asistencia**, si no se socorre a la víctima ni se da cuenta a la autoridad.
- Las lesiones culposas graves se persiguen a instancia de la persona afectada.

Si te citó la Policía o la Fiscalía, **no declares sin abogado**. Es tu derecho y es el momento de usarlo.`,
    voz: 'Un siniestro con lesionados o fallecidos puede tener una investigación penal, además del reclamo económico: lesiones culposas, homicidio culposo u omisión de asistencia. Si te citó la policía o la fiscalía, no declares sin abogado. Es tu derecho, y es el momento de usarlo.',
    fuentes: [{ t: 'Código Penal, arts. 314, 321, 322 y 332', u: `${CP}/314` }],
    derivar: 'abogado', sugerir: ['abogado_cuando', 'deberes'],
  },

  // ------------------------------------------------------------------ Según el caso
  {
    id: 'pasajero', tema: 'casos', titulo: 'Iba como pasajero',
    claves: ['pasajero', 'pasajera', 'omnibus', 'bondi', 'taxi', 'uber', 'cabify', 'remise', 'iba de acompañante', 'iba atras', 'me cai en el omnibus', 'freno el omnibus', 'boleto'],
    respuesta: `Como pasajero sos un **tercero**: tus lesiones están cubiertas por el SOA del vehículo responsable, con las exclusiones de la ley (por ejemplo, familiares cercanos del conductor, o pasajeros de transporte pago que ya tengan otro seguro por ese riesgo).

Qué guardar:
- **Matrícula, número de coche y línea** (ómnibus), o los datos del viaje en la aplicación.
- **Boleto**, captura del viaje o comprobante de pago.
- Hora, lugar y nombre de otros pasajeros que hayan visto.
- Constancia médica del mismo día.

En transporte de pasajeros suele haber además un seguro propio del servicio: el abogado te dice contra quién conviene ir.`,
    voz: 'Como pasajero, sos un tercero. Así que tus lesiones las cubre el seguro obligatorio del vehículo responsable, con algunas exclusiones. Guardá la matrícula o el número de coche, el boleto o la captura del viaje, la hora y el lugar. Y hacete ver por un médico el mismo día. El abogado te dice contra quién conviene reclamar.',
    fuentes: [{ t: 'Ley 18.412, arts. 2 y 6', u: `${L18412}/6` }],
    derivar: 'abogado', sugerir: ['soa_reclamo', 'atencion_medica'],
  },
  {
    id: 'peaton_ciclista', tema: 'casos', titulo: 'Peatones y ciclistas',
    claves: ['peaton', 'atropelle', 'atropello', 'atropellaron', 'me atropellaron', 'ciclista', 'bicicleta', 'bici', 'monopatin', 'cruzando', 'cebra', 'senda peatonal', 'niño', 'nino'],
    respuesta: `**Si te atropellaron:** sos un tercero cubierto por el SOA del vehículo. Pedí la matrícula y el seguro, que quede el parte policial, y hacete ver el mismo día. Si el vehículo se fue o no tenía seguro, existe la cobertura especial.

**Si atropellaste a alguien:** 911 de inmediato, no muevas a la persona ni el vehículo, quedate en el lugar y hacé la espirometría (con víctimas es obligatoria). No discutas responsabilidades ni ofrezcas plata en la calle: avisá a tu aseguradora y hablá con el abogado antes de declarar.`,
    voz: 'Si te atropellaron, sos un tercero cubierto por el seguro obligatorio del vehículo: pedí la matrícula y el seguro, que quede el parte policial, y hacete ver el mismo día. Si atropellaste a alguien: nueve once de inmediato, no muevas a la persona ni el vehículo, quedate en el lugar, y hablá con el abogado antes de declarar.',
    fuentes: [{ t: 'Ley 18.412, arts. 2 y 22', u: `${L18412}/2` }, { t: 'Ley 18.191, arts. 43 y 48', u: `${L18191}/43` }],
    derivar: 'abogado', sugerir: ['emergencia_heridos', 'soa_reclamo', 'penal'],
  },
  {
    id: 'moto', tema: 'casos', titulo: 'Siniestros en moto',
    claves: ['moto', 'motociclista', 'motoquero', 'casco', 'birrodado', 'me cai de la moto', 'delivery', 'reparto', 'pedidosya'],
    respuesta: `En moto las lesiones suelen ser lo principal:

- **No te saques el casco** si te duele el cuello o la cabeza: esperá a la emergencia.
- Fotografiá el **casco, la ropa y la moto** tal como quedaron, y guardalos sin reparar ni lavar.
- Si chocaste con otro vehículo, tus lesiones se reclaman al **SOA de ese vehículo**.
- Si estabas trabajando (reparto, mensajería), avisá también a tu empleador o a la plataforma: puede corresponder la cobertura por accidente de trabajo.

El chaleco reflectivo es de uso obligatorio para motociclistas.`,
    voz: 'En moto, lo principal suelen ser las lesiones. No te saques el casco si te duele el cuello o la cabeza: esperá a la emergencia. Sacale fotos al casco, la ropa y la moto como quedaron, y guardalos sin reparar. Si chocaste con otro vehículo, tus lesiones se reclaman al seguro obligatorio de ese vehículo. Y si estabas trabajando, avisá también a tu empleador.',
    fuentes: [{ t: 'Ley 19.061, art. 7', u: 'https://www.impo.com.uy/bases/leyes/19061-2013/7' }, { t: 'Ley 18.412, art. 13', u: `${L18412}/13` }],
    derivar: 'abogado', sugerir: ['soa_reclamo', 'atencion_medica'],
  },
  {
    id: 'estacionado', tema: 'casos', titulo: 'Me chocaron el auto estacionado',
    claves: ['estacionado', 'auto estacionado', 'chocaron el auto estacionado', 'chocaron estacionado', 'estaba estacionado', 'estacionada', 'estacionamiento', 'parking', 'lo encontre chocado', 'cuando volvi', 'me rayaron', 'rayon', 'nota en el parabrisas', 'dejaron un papel', 'no estaba'],
    respuesta: `- **No lo muevas** todavía: fotos de los daños, de la posición del auto y de la calle.
- Buscá **restos del otro vehículo** (pintura, plásticos) y fotografialos.
- Preguntá a vecinos, porteros y comercios: **testigos y cámaras**. Pedí que guarden la filmación.
- Si dejaron una nota con datos, fotografiala tal como estaba.
- **Denuncia policial** en la seccional y aviso a tu aseguradora dentro de los 5 días.

Sin identificar al responsable, los daños materiales solo los cubre tu propio seguro, según tu cobertura.`,
    voz: 'No lo muevas todavía: sacá fotos de los daños y de cómo quedó el auto. Buscá restos de pintura o plásticos del otro vehículo. Preguntá a vecinos y comercios por testigos y cámaras, y pedí que guarden la filmación. Después, denuncia en la seccional y aviso a tu aseguradora dentro de los cinco días.',
    fuentes: [{ t: 'Ley 19.678, art. 34', u: `${L19678}/34` }],
    sugerir: ['testigos', 'aviso_seguro', 'sin_seguro_fuga'],
  },
  {
    id: 'animal', tema: 'casos', titulo: 'Choque con un animal suelto',
    claves: ['animal', 'vaca', 'caballo', 'perro', 'oveja', 'animal suelto', 'ganado', 'jabali', 'carpincho', 'animal en la ruta', 'toro', 'ternero'],
    respuesta: `- Señalizá bien: un animal en la ruta es un peligro para el que viene atrás.
- Llamá al **911** (en ruta, Policía Caminera) para que quede constancia y retiren al animal.
- Fotos del animal, de la **marca o caravana** si tiene, de alambrados o porteras abiertas cerca, y de tu vehículo.
- Anotá el kilómetro y el nombre del establecimiento más próximo.

Puede haber un responsable (el dueño o quien tenía el animal a su cuidado), pero hay que identificarlo y probarlo: por eso las fotos de la marca y el parte son la clave. El abogado evalúa contra quién ir.`,
    voz: 'Señalizá bien, porque un animal en la ruta es un peligro para el que viene atrás. Llamá al nueve once para que quede constancia. Sacá fotos del animal, de la marca o caravana si tiene, de alambrados o porteras abiertas cerca, y anotá el kilómetro. Puede haber un responsable, pero hay que identificarlo: por eso la marca y el parte son la clave.',
    fuentes: [],
    derivar: 'abogado', sugerir: ['policia_denuncia', 'fotos', 'aviso_seguro'],
  },
  {
    id: 'pozo_obra', tema: 'casos', titulo: 'Pozo, obra sin señalizar o despiste',
    claves: ['pozo', 'bache', 'obra', 'sin señalizar', 'sin senalizar', 'columna', 'arbol', 'despiste', 'me despiste', 'cordon', 'intendencia', 'tapa', 'zanja', 'calle rota', 'objeto fijo'],
    respuesta: `Cuando no hay otro vehículo, la prueba del **estado del lugar** es todo:

- Fotos del pozo u obstáculo **con algo que dé escala** (un zapato, una regla), y de la falta de señalización.
- Fotos de lejos, para que se vea que no se podía advertir.
- Ubicación exacta y hora; testigos y vecinos que sepan desde cuándo está así.
- Denuncia policial y aviso a tu aseguradora.

Un pozo se tapa o una obra se señaliza en días: un **acta notarial de constatación** hecha enseguida deja probado cómo estaba. Si corresponde reclamar a quien debía mantener o señalizar la vía, lo define el abogado, y esos reclamos pueden tener reglas y plazos propios.`,
    voz: 'Cuando no hay otro vehículo, la prueba del estado del lugar es todo. Sacá fotos del pozo o del obstáculo con algo que dé escala, y de la falta de señalización. Anotá la ubicación exacta y buscá vecinos que sepan desde cuándo está así. Como un pozo se tapa en días, un acta del escribano hecha enseguida deja probado cómo estaba.',
    fuentes: [],
    derivar: 'escribano', sugerir: ['escribano_acta', 'aviso_seguro', 'abogado_cuando'],
  },
  {
    id: 'cadena', tema: 'casos', titulo: 'Choque en cadena',
    claves: ['cadena', 'choque multiple', 'multiple', 'varios autos', 'tres autos', 'cuatro autos', 'carambola', 'me empujaron contra', 'me empujaron'],
    respuesta: `Con tres o más vehículos, lo importante es reconstruir **el orden de los impactos**:

- Fotos de **todos** los vehículos en su posición, adelante y atrás de cada uno.
- Datos y seguro de **cada conductor**, no solo del que te tocó.
- Anotá cuántos golpes sentiste y en qué orden: si primero te chocaron y después chocaste al de adelante, o al revés.
- Testigos de afuera de la fila.

Con varios involucrados suele haber varias aseguradoras discutiendo entre sí: no firmes nada con ninguna hasta hablar con el abogado.`,
    voz: 'Con tres o más vehículos, lo importante es reconstruir el orden de los impactos. Sacá fotos de todos los vehículos en su posición. Y tomá los datos y el seguro de cada conductor, no solo del que te tocó. Anotá cuántos golpes sentiste y en qué orden. Y no firmes nada con ninguna aseguradora hasta hablar con el abogado.',
    fuentes: [],
    derivar: 'abogado', sugerir: ['fotos', 'datos_tercero', 'no_firmar'],
  },

  // ------------------------------------------------------------------ Abogado y escribano
  {
    id: 'abogado_cuando', tema: 'profesionales', titulo: 'Cuándo hablar con el abogado',
    claves: ['abogado', 'necesito abogado', 'hablar con abogado', 'asesoramiento', 'asesor', 'consulta', 'mateo', 'pacheco', 'derivar', 'profesional', 'me asesoren', 'contactar', 'hablar con alguien', 'persona real', 'humano'],
    respuesta: `Conviene consultar al abogado cuando:

- Hay **lesionados o fallecidos**.
- Te citó la **Policía o la Fiscalía**.
- El otro no tiene seguro, se fugó o **discute la responsabilidad**.
- La aseguradora **rechazó**, demora o te hizo una oferta.
- Te piden **firmar** algo.

Desde el legajo podés enviarle el resumen del caso por WhatsApp o mail con un toque. Cuanto más completo esté, menos idas y vueltas.`,
    voz: 'Conviene hablar con el abogado en estos casos. Si hay lesionados. Si te citó la policía o la fiscalía. Si el otro no tiene seguro, o discute la responsabilidad. Si la aseguradora rechazó el reclamo, o te hizo una oferta. O si te piden que firmes algo. Desde el legajo le mandás el resumen del caso con un toque.',
    fuentes: [],
    derivar: 'abogado', sugerir: ['honorarios', 'no_firmar'],
  },
  {
    id: 'honorarios', tema: 'profesionales', titulo: 'Honorarios y cómo verificar a un profesional',
    claves: ['honorarios', 'cuanto cobra', 'cobran', 'costo', 'precio', 'a resultado', 'cuota litis', 'porcentaje', 'gratis', 'matricula del abogado', 'verificar', 'es abogado de verdad', 'abogado es de verdad', 'abogado trucho', 'trucho', 'habilitado'],
    respuesta: `- Los honorarios se **acuerdan con el cliente** y el acuerdo se prueba **por escrito**. Pedilo antes de empezar.
- El pacto "a resultado" (cuota litis) está admitido si se celebra **por escrito y antes** de la intervención profesional. Que diga el porcentaje y qué gastos van aparte.
- Para **verificar** que alguien es abogado o escribano habilitado, usá la Consulta de Profesionales del Poder Judicial: se busca por nombre, cédula o matrícula.

Las condiciones concretas las conversás directamente con el profesional.`,
    voz: 'Los honorarios se acuerdan por escrito, y antes de empezar. Si es a resultado, que el acuerdo diga el porcentaje y qué gastos van aparte. Y para verificar que alguien es abogado o escribano habilitado, está la consulta de profesionales del Poder Judicial.',
    fuentes: [{ t: 'Ley 15.750, art. 144', u: 'https://www.impo.com.uy/bases/leyes/15750-1985/144' }, { t: 'Código de Ética del Colegio de Abogados, 3.13', u: CAU }, { t: 'Poder Judicial: consulta de profesionales', u: PJ }],
    sugerir: ['abogado_cuando', 'no_firmar'],
  },
  {
    id: 'escribano_acta', tema: 'profesionales', titulo: 'Acta notarial de constatación',
    claves: ['escribano', 'para que sirve el escribano', 'que hace el escribano', 'acta', 'acta notarial', 'constatacion', 'constatar', 'notarial', 'certificar', 'maximiliano', 'piñero', 'pinero', 'fecha cierta', 'dar fe', 'plena fe', 'whatsapp como prueba', 'capturas'],
    respuesta: `Un **acta notarial** es un instrumento público donde el escribano registra hechos, cosas y declaraciones que **presencia o comprueba**. Hace plena fe de que el acto se otorgó y de su **fecha**, salvo que se pruebe su falsedad.

Sirve cuando la prueba se puede perder o discutir:
- **Estado del vehículo** antes de repararlo.
- **El lugar**: un pozo, una obra sin señalizar, un cartel tapado.
- **Mensajes y audios** de WhatsApp, o una filmación en el dispositivo de un tercero.
- El **conjunto de fotos del legajo**, con sus sellos de integridad.

Desde el legajo podés pedirle presupuesto y coordinación al escribano.`,
    voz: 'Un acta notarial es un documento público donde el escribano deja registrado lo que él mismo presencia o comprueba, y da fe de la fecha. Sirve cuando la prueba se puede perder o discutir: el estado del vehículo antes de repararlo, un pozo o una obra sin señalizar, mensajes de WhatsApp, o las fotos del legajo. Desde el legajo le podés pedir presupuesto al escribano.',
    fuentes: [{ t: 'Reglamento Notarial (Acordada 7533), arts. 170 y 181', u: 'https://www.impo.com.uy/bases/acordadas-scj-originales/7533-2004' }, { t: 'Código Civil, arts. 1574 y 1575', u: `${CC}/1574` }],
    derivar: 'escribano', sugerir: ['sello_integridad', 'escribano_otros', 'reparar'],
  },
  {
    id: 'escribano_otros', tema: 'profesionales', titulo: 'Otros servicios del escribano',
    claves: ['certificacion de firmas', 'firma certificada', 'carta poder', 'poder para', 'titulo del auto', 'compraventa', 'vender el auto', 'transferencia', 'titulos', 'acuerdo firmado', 'destruccion total', 'baja del vehiculo'],
    respuesta: `Además de las actas, alrededor de un siniestro el escribano suele intervenir en:

- **Certificación de firmas** de un acuerdo o un recibo, para que nadie discuta después quién firmó y cuándo.
- **Cartas poder**, si otra persona va a hacer trámites por vos.
- **Títulos del vehículo** y estudio de la documentación cuando hay destrucción total y la aseguradora pide la transferencia.
- **Compraventa** del vehículo, antes o después del siniestro.

Qué corresponde en tu caso y cuánto cuesta lo conversás con el escribano.`,
    voz: 'Además de las actas, el escribano interviene en otras cosas. Certifica las firmas de un acuerdo. Hace cartas poder, si otra persona va a hacer trámites por vos. Y se ocupa de los títulos del vehículo, cuando hay destrucción total o una compraventa. Qué corresponde en tu caso, lo conversás con él.',
    fuentes: [],
    derivar: 'escribano', sugerir: ['escribano_acta', 'oferta'],
  },

  // ------------------------------------------------------------------ Sobre la app
  {
    id: 'sello_integridad', tema: 'app', titulo: 'El sello de integridad del legajo',
    claves: ['sello', 'hash', 'integridad', 'huella', 'sha', 'adulterar', 'modificar la foto', 'sirve como prueba', 'validez', 'cadena de custodia', 'resguardo'],
    respuesta: `Cada archivo que cargás recibe una **huella digital (SHA-256)**: un código que cambia por completo si al archivo se le toca un solo píxel. Al sellar el legajo se calcula además una huella del conjunto.

**Qué prueba:** que los archivos no cambiaron desde que los cargaste.

**Qué no prueba:** quién sacó la foto, que lo que muestra sea cierto, ni la fecha frente a terceros (la hora es la de tu teléfono).

Para darle **fecha cierta**, el camino es un acta del escribano sobre esas huellas: él deja constancia de qué archivos existían y en qué día.`,
    voz: 'Cada foto que cargás recibe una huella digital: un código que cambia por completo si al archivo le tocan un solo píxel. Eso prueba que los archivos no cambiaron desde que los cargaste. No prueba quién sacó la foto, ni la fecha frente a terceros. Para darle fecha cierta, el camino es un acta del escribano sobre esas huellas.',
    fuentes: [{ t: 'Código Civil, arts. 1574 y 1575', u: `${CC}/1574` }],
    derivar: 'escribano', sugerir: ['escribano_acta', 'fotos'],
  },
  {
    id: 'privacidad', tema: 'app', titulo: 'Qué pasa con mis datos',
    claves: ['privacidad', 'mis datos', 'datos personales', 'donde se guarda', 'quien ve', 'seguro es', 'confidencial', 'borrar mis datos', 'eliminar cuenta', 'proteccion de datos'],
    respuesta: `- Los legajos, las fotos y tus vehículos se guardan **en este dispositivo**. No se suben a ningún servidor.
- Salen de tu teléfono **solo cuando vos los enviás** al abogado o al escribano, o cuando exportás el legajo.
- Los datos de terceros (el otro conductor, testigos) y los de salud son especialmente delicados: usalos solo para el reclamo.
- Podés borrar todo desde **Más → Mis datos**.

El detalle está en el aviso de privacidad de la app.`,
    voz: 'Tus legajos, las fotos y tus vehículos se guardan en este dispositivo: no se suben a ningún servidor. Solo salen de tu teléfono cuando vos los enviás al abogado o al escribano. Y podés borrar todo cuando quieras desde el menú Más.',
    fuentes: [{ t: 'Ley 18.331', u: L18331 }],
    sugerir: ['sello_integridad', 'que_es'],
  },
  {
    id: 'que_es', tema: 'app', titulo: 'Qué es MV Tránsito',
    claves: ['que es esto', 'que sos', 'quien sos', 'como funciona', 'para que sirve la app', 'para que sirve esto', 'vera', 'que podes hacer', 'ayuda', 'como te uso', 'sos una persona', 'sos un robot', 'inteligencia artificial'],
    respuesta: `Soy **Vera**, la asistente de MV Tránsito. Soy un programa, no una persona.

Te ayudo a:
- Saber **qué hacer** en el momento de un siniestro, paso a paso y por voz.
- Armar un **legajo** con fotos, datos, testigos y plazos, sellado y listo para enviar.
- Entender **seguros, SOA y plazos** en Uruguay, con la fuente de cada dato.
- Llegar al **abogado** y al **escribano** con el caso ordenado.

Te doy orientación general: las decisiones de tu caso las tomás con el profesional.`,
    voz: 'Soy Vera, la asistente de MV Tránsito. Soy un programa, no una persona. Te ayudo a saber qué hacer en el momento de un siniestro. A armar un legajo con fotos, datos y plazos. Y a llegar al abogado y al escribano con el caso ordenado. Te doy orientación general: las decisiones de tu caso las tomás con el profesional.',
    fuentes: [],
    sugerir: ['primeros_pasos', 'plazos', 'abogado_cuando'],
  },
  {
    id: 'directorio', tema: 'app', titulo: 'Teléfonos de aseguradoras y emergencias',
    claves: ['telefono', 'numero', 'numero del seguro', 'telefono del seguro', 'telefono de', 'llamar', 'bse', 'sura', 'mapfre', 'porto', 'sancor', 'grua', 'auxilio', 'remolque', 'guinche', 'directorio', 'aseguradoras'],
    respuesta: `En **Directorio** tenés los teléfonos de emergencia y los de siniestros y auxilio de las aseguradoras que operan en Uruguay, con un toque para llamar.

Cada número muestra de dónde salió y cuándo se verificó. Si alguno cambió, el que manda es el que figura en tu póliza.`,
    voz: 'En el directorio tenés los teléfonos de emergencia y los de siniestros y auxilio de las aseguradoras, con un toque para llamar. Si alguno cambió, el que manda es el que figura en tu póliza.',
    fuentes: [],
    acciones: ['abrir_directorio'], sugerir: ['aviso_seguro', 'emergencia_heridos'],
  },
]);

export const KB_POR_ID = Object.freeze(Object.fromEntries(KB.map((e) => [e.id, e])));

// Frases fijas de Vera que no son respuestas de la base.
export const FRASES = Object.freeze({
  saludo: {
    texto: 'Hola, soy Vera. Contame qué pasó o preguntame lo que necesites sobre siniestros de tránsito, seguros y plazos. Si acabás de chocar, tocá **Tuve un siniestro** y te voy guiando.',
    voz: 'Hola, soy Vera. Contame qué pasó, o preguntame lo que necesites sobre siniestros, seguros y plazos. Si acabás de chocar, tocá "Tuve un siniestro" y te voy guiando.',
  },
  gracias: {
    texto: 'De nada. Acá estoy para lo que necesites.',
    voz: 'De nada. Acá estoy para lo que necesites.',
  },
  no_se: {
    texto: 'Eso no lo tengo confirmado en una fuente oficial, y prefiero no inventarte una respuesta. Te sugiero consultarlo con el abogado: desde acá le podés escribir con el caso ya armado.',
    voz: 'Eso no lo tengo confirmado en una fuente oficial, y prefiero no inventarte una respuesta. Te sugiero consultarlo con el abogado: desde acá le podés escribir con el caso ya armado.',
  },
  anotado: {
    texto: 'Listo, lo anoté en el legajo.',
    voz: 'Listo, lo anoté en el legajo.',
  },
  detecte: {
    texto: 'Detecté estos datos. ¿Los anoto en el legajo como datos del otro vehículo?',
    voz: 'Detecté estos datos. ¿Los anoto en el legajo, como datos del otro vehículo?',
  },
  escucho: {
    texto: 'Te escucho.',
    voz: 'Te escucho.',
  },
});
