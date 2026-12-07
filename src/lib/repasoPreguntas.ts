/**
 * Las preguntas de repaso, escritas una por una. Los números de los textos son
 * los de las fichas rivales en la pizarra. El lugar correcto no se escribe: sale
 * de la propia jugada, así nunca contradice a la lección.
 */
export interface PreguntaEscrita {
  /**
   * Sin tipo: ¿a dónde va la ficha en este paso? (la cancha se ve como estaba antes).
   * 'ubica': la ficha se esconde y se pregunta dónde se para antes de este paso.
   */
  tipo?: 'ubica';
  /** Número de paso, contando desde 0. */
  paso: number;
  ficha: string;
  situacion: string;
  /** Por qué el lugar correcto es el correcto. */
  bien: string;
  /** Los dos lugares equivocados y qué error hay en cada uno: [x, y, porqué]. */
  mal: [[number, number, string], [number, number, string]];
}

export const PREGUNTAS: Record<string, PreguntaEscrita> = {
  // ───────────────────────────── 1-3-2-1 ─────────────────────────────
  'lat-segundo-palo': {
    paso: 1, ficha: 'LD',
    situacion: 'El rival tiene el balón en la otra banda.',
    bien: 'Cerrado a la altura del segundo palo llega primero si viene el centro.',
    mal: [
      [92, 66, 'Pegado a la raya deja libre el segundo palo, justo donde cae el centro.'],
      [72, 46, 'Adelantado queda fuera de la jugada: el centro pasa por detrás suyo.'],
    ],
  },
  'lat-cuando-subir': {
    paso: 3, ficha: 'LD',
    situacion: 'El medio tiene el balón de frente, hay espacio por la derecha y los otros dos defensas se quedan.',
    bien: 'Están las tres señales: sube por fuera, a toda velocidad, y la pide adelante.',
    mal: [
      [68, 42, 'Por dentro se mete entre los rivales y le quita espacio al medio.'],
      [64, 70, 'Cerrarse es para defender. Aquí están las tres señales para subir.'],
    ],
  },
  '1321-sistema': {
    paso: 4, ficha: 'LI',
    situacion: 'Atacamos, y en este sistema no hay volantes de banda.',
    bien: 'El ancho lo dan los laterales cuando suben por fuera.',
    mal: [
      [30, 62, 'Por dentro ya están los dos medios: se amontonan y la banda queda vacía.'],
      [34, 88, 'Tan atrás no le da ancho a nadie: el rival solo tiene que cuidar el centro.'],
    ],
  },
  '1321-salida': {
    paso: 0, ficha: 'LD',
    situacion: 'Saque de arco nuestro y queremos salir jugando.',
    bien: 'Abierto hasta la raya es un pase corto y limpio: el rival no alcanza a tapar a los tres de atrás.',
    mal: [
      [66, 86, 'Tan cerca del arquero y del central, un solo rival los tapa a todos.'],
      [84, 46, 'Tan arriba, el arquero pierde el pase corto y hay que reventarla.'],
    ],
  },
  '1321-laterales': {
    paso: 1, ficha: 'LD',
    situacion: 'El medio tiene el balón por dentro y nadie está dando el ancho.',
    bien: 'Sube por fuera mientras el medio atrae al rival hacia adentro: la banda queda libre.',
    mal: [
      [72, 38, 'Por dentro le quita el espacio al medio, que va a conducir hacia ahí.'],
      [64, 68, 'Si se queda adentro, la banda sigue vacía y el ataque no tiene salida.'],
    ],
  },
  '1321-medios': {
    paso: 1, ficha: 'MD',
    situacion: 'Los dos medios están en la misma línea y el izquierdo baja a pedirla.',
    bien: 'Uno baja y el otro se adelanta entre líneas: así hay pase a la espalda de los rivales.',
    mal: [
      [64, 72, 'Si bajan los dos, nadie recibe a la espalda de los rivales.'],
      [88, 56, 'Abierto en la raya se aleja del otro medio y el centro queda vacío.'],
    ],
  },
  '1321-defensa': {
    paso: 1, ficha: 'LI',
    situacion: 'El rival abre el balón al 4, por nuestra izquierda.',
    bien: 'Sale el lateral de ese lado. Si saliera un medio, se abriría el centro.',
    mal: [
      [40, 73, 'Si el lateral se cierra, el 4 avanza solo por la banda.'],
      [30, 52, 'Muy adelante y por dentro: el 4 lo pasa por fuera con un toque.'],
    ],
  },
  '1321-presion': {
    paso: 1, ficha: 'DC',
    situacion: 'El arquero rival la juega con el 2.',
    bien: 'Corre en curva: aprieta al 2 y a la vez le tapa la vuelta hacia el otro lado.',
    mal: [
      [22, 26, 'Llegando por fuera le deja libre el arquero y todo el otro lado.'],
      [62, 27, 'Irse hacia el 3 le da tiempo al 2 para levantar la cabeza y elegir.'],
    ],
  },
  '1321-contra': {
    paso: 3, ficha: 'MD',
    situacion: 'Robamos, y el delantero aguanta el balón de espaldas.',
    bien: 'Sale disparado al costado del delantero: con tres carriles, el rival no alcanza a cubrir todo.',
    mal: [
      [58, 53, 'Pegado al delantero le trae más rivales encima y no abre ningún carril.'],
      [88, 70, 'Se queda atrás, y la ventaja de la contra dura solo unos segundos.'],
    ],
  },
  '1321-puestos': {
    paso: 2, ficha: 'LI',
    situacion: 'El lateral izquierdo había subido y la jugada ya terminó.',
    bien: 'Vuelve siempre a la línea de tres. Los laterales son defensas primero.',
    mal: [
      [26, 42, 'Si se queda arriba, atrás son solo dos y su banda queda abierta.'],
      [37, 70, 'Por el centro se junta con los medios y la línea de tres no se arma.'],
    ],
  },
  '1321-cambio': {
    paso: 3, ficha: 'CT',
    situacion: 'Vamos a pasar al 1-2-3-1 para ir a buscar el partido.',
    bien: 'El central sube a medio centro. Atrás quedan los dos laterales, más cerrados.',
    mal: [
      [12, 86, 'En el 1-2-3-1 atrás juegan dos, y van a ser los laterales: ahí sobra.'],
      [72, 22, 'De segundo delantero deja vacío el centro: falta quien ordene el medio.'],
    ],
  },
  'amplitud-1321': {
    paso: 1, ficha: 'LD',
    situacion: 'Recuperamos el balón y estamos todos apretados en el centro.',
    bien: 'Abierto hasta la raya obliga al rival a estirarse, y aparecen huecos por dentro.',
    mal: [
      [72, 58, 'A medio camino, un mismo rival lo cuida a él y a los medios.'],
      [76, 90, 'Hacia atrás no estira a nadie: el rival sigue cerrado por dentro.'],
    ],
  },
  'apoyos-1321': {
    paso: 2, ficha: 'MI',
    situacion: 'El medio izquierdo le pasa el balón al otro medio.',
    bien: 'Pasa y se mueve a un espacio nuevo, más arriba: ya es otra vez opción de pase.',
    mal: [
      [30, 73, 'Detrás de sus compañeros no ayuda a avanzar, y atrás ya había apoyo.'],
      [55, 47, 'Se va encima del que recibió y le lleva su marca.'],
    ],
  },
  'pared-1321': {
    paso: 2, ficha: 'MD',
    situacion: 'El medio le pasó al delantero y tiene al 2 encima.',
    bien: 'Corre a la espalda del 2: ahí le devuelven y el rival queda eliminado.',
    mal: [
      [72, 64, 'Pasó y se quedó mirando: el delantero no tiene a quién devolvérsela.'],
      [42, 44, 'Se va al otro lado del delantero, y el hueco está a la espalda del 2.'],
    ],
  },
  'cobertura-1321': {
    paso: 2, ficha: 'CT',
    situacion: 'El lateral izquierdo ya salió a tapar al 4.',
    bien: 'Detrás y en diagonal: si pasan al lateral, el central ya está ahí.',
    mal: [
      [32, 52, 'Si salen los dos al balón, una sola jugada los elimina a los dos.'],
      [58, 87, 'Tan lejos no es cobertura: si pasan al lateral, el 4 llega solo al área.'],
    ],
  },
  'tercer-hombre-1321': {
    paso: 2, ficha: 'MI',
    situacion: 'El balón viaja al delantero, y el 5 tiene marcado al medio izquierdo.',
    bien: 'Se desmarca hacia adelante mientras el 5 mira el balón: va a recibir de frente al arco.',
    mal: [
      [49, 55, 'Por el centro sigue rodeado: recibiría marcado otra vez.'],
      [30, 69, 'Bajar lo aleja de la jugada, y el delantero queda sin nadie a quien dejársela.'],
    ],
  },
  'cambio-orientacion-1321': {
    paso: 1, ficha: 'LD',
    situacion: 'Atacamos por la izquierda y el rival juntó a su gente en ese lado.',
    bien: 'Abierto en la banda contraria está solo: ahí se termina la jugada.',
    mal: [
      [64, 70, 'Se acerca al balón y regala la banda que está libre.'],
      [72, 34, 'Por dentro y tan arriba lo toma un defensa. Su ventaja es estar solo afuera.'],
    ],
  },
  'relevos-1321': {
    paso: 1, ficha: 'MD',
    situacion: 'El lateral derecho subió y el medio de ese lado le pasa el balón.',
    bien: 'Retrocede y cubre el espacio del lateral, sin que nadie se lo pida.',
    mal: [
      [74, 37, 'Si sube él también, por la derecha no queda nadie atrás.'],
      [38, 68, 'Cubre un lado que ya tiene gente. El hueco quedó a la derecha.'],
    ],
  },
  'tras-perdida-1321': {
    paso: 2, ficha: 'LD',
    situacion: 'Perdimos el balón arriba y los tres más cercanos ya están apretando.',
    bien: 'Los demás se repliegan y cierran: si la presión falla, ya estamos armados.',
    mal: [
      [78, 24, 'Ya hay tres apretando. Si va uno más, nadie cierra atrás.'],
      [95, 50, 'Pegado a la raya deja abierto el camino por dentro, que es el más peligroso.'],
    ],
  },
  'atraer-1321': {
    paso: 4, ficha: 'LI',
    situacion: 'Juntamos rivales en el centro y el lateral izquierdo recibió solo en la banda.',
    bien: 'Avanza por fuera con campo libre. Para eso atrajimos al rival por dentro.',
    mal: [
      [30, 42, 'Por dentro vuelve a donde juntamos a los rivales.'],
      [20, 70, 'Volver atrás les da tiempo de ordenarse y se pierde la ventaja.'],
    ],
  },
  'inferioridad-1321': {
    paso: 1, ficha: 'LI',
    situacion: 'Nos pillan mal parados: tres rivales contra dos de los nuestros.',
    bien: 'Retrocede junto al central y cierra el centro. Así gana tiempo para que vuelvan los demás.',
    mal: [
      [36, 59, 'Si sale al balón y lo pasan, el central queda solo contra todos.'],
      [12, 72, 'Irse con el de la banda abre el centro, que es lo más peligroso.'],
    ],
  },
  'corner-1321': {
    paso: 1, ficha: 'DC',
    situacion: 'Córner desde la derecha. Un medio va a llegar en carrera al punto penal.',
    bien: 'Ataca el primer palo y arrastra a su marcador: el punto penal queda libre para el medio.',
    mal: [
      [28, 8, 'Al segundo palo no arrastra a nadie del primer palo, que queda sin atacar.'],
      [56, 36, 'Se sale del área justo cuando viene el centro: ya no es peligro.'],
    ],
  },
  'arq-mano-a-mano-1321': {
    tipo: 'ubica', paso: 2, ficha: 'AR',
    situacion: 'El 7 se va solo hacia el arco con el balón.',
    bien: 'Sale a achicar por el camino entre el balón y el arco: cada paso le tapa más arco.',
    mal: [
      [50, 96, 'En la línea, el 7 ve el arco entero y elige dónde patear.'],
      [32, 91, 'Cargado a un costado le deja abierto el otro palo.'],
    ],
  },
  'arq-saque-1321': {
    tipo: 'ubica', paso: 3, ficha: 'AR',
    situacion: 'El arquero ya sacó y el lateral derecho tiene el balón.',
    bien: 'Al borde del área es el pase de vuelta si presionan al lateral.',
    mal: [
      [50, 96, 'Metido en el arco no es opción de pase: si presionan al lateral, queda sin salida atrás.'],
      [76, 80, 'Encima del lateral no le abre un pase y deja el arco solo.'],
    ],
  },
  'def-uno-contra-uno-1321': {
    paso: 1, ficha: 'LI',
    situacion: 'El 4 viene de frente con el balón.',
    bien: 'Se acerca y frena a un metro y medio: cerca para molestar, lejos para que no lo pasen.',
    mal: [
      [9, 51, 'Si llega pasado, el 4 lo elimina con un toque.'],
      [38, 72, 'Tan lejos no lo frena: el 4 avanza con el balón hasta el área.'],
    ],
  },
  'def-anticipo-1321': {
    paso: 3, ficha: 'CT',
    situacion: 'El 5 le da un pase flojo al 7.',
    bien: 'Pase flojo es la señal: anticipa por delante y roba antes de que el 7 controle.',
    mal: [
      [37, 85, 'Retroceder le regala el control y el giro al 7.'],
      [66, 74, 'Se aleja del 7 y lo deja recibir solo, de frente al arco.'],
    ],
  },
  'mc-lineas-pase-1321': {
    tipo: 'ubica', paso: 3, ficha: 'MD',
    situacion: 'El 6 tiene el balón y busca al 7, su delantero.',
    bien: 'En la línea entre el 6 y el 7 le tapa el pase, y tienen que jugar por fuera.',
    mal: [
      [76, 42, 'Si sale a perseguir el balón, abre el pase al 7.'],
      [54, 46, 'Ahí no tapa nada: el pase del 6 al 7 le pasa por detrás.'],
    ],
  },
  'mc-girar-1321': {
    paso: 2, ficha: 'MI',
    situacion: 'El 5 le vino encima al medio izquierdo, que la devuelve de primera al central.',
    bien: 'Se mueve al hueco que dejó el 5 cuando salió a presionarlo.',
    mal: [
      [35, 75, 'Baja hasta el central, y el 5 puede presionar a los dos juntos.'],
      [64, 62, 'Se junta con el otro medio, donde hay más rivales y menos espacio.'],
    ],
  },
  'del-area-1321': {
    paso: 2, ficha: 'DC',
    situacion: 'El delantero se había alejado de su marca y el lateral levanta la cabeza para centrar.',
    bien: 'Pica al primer palo por delante del defensa: ese cambio de dirección es el desmarque.',
    mal: [
      [24, 11, 'A esa zona llega un medio. Si nadie ataca el primer palo, la defensa no se mueve.'],
      [51, 38, 'Se sale del área justo cuando viene el centro.'],
    ],
  },
  'del-pivote-1321': {
    paso: 3, ficha: 'DC',
    situacion: 'El delantero aguantó el balón y lo descarga al medio derecho, que llega de frente.',
    bien: 'Toca y gira hacia el arco: vuelve a ser opción adelante.',
    mal: [
      [76, 34, 'En la banda se aleja del arco, y por ahí va a subir el lateral.'],
      [34, 35, 'Se aleja del balón y del arco: el medio queda sin pase adelante.'],
    ],
  },
  'lat-ofensivo': {
    paso: 1, ficha: 'LD',
    situacion: 'El medio tiene el balón y el rival se cierra por dentro.',
    bien: 'Sube pegado a la línea: el carril de afuera está libre.',
    mal: [
      [70, 33, 'Por dentro se mete justo donde el rival está cerrado.'],
      [67, 75, 'Se queda cuidando, y eso ya lo hacen el central y el otro lateral.'],
    ],
  },
  'lat-defensivo': {
    paso: 1, ficha: 'LI',
    situacion: 'El lateral derecho subió al ataque con el balón.',
    bien: 'Se cierra y forma pareja con el central: si la perdemos, ya estamos parados.',
    mal: [
      [10, 46, 'Si suben los dos laterales, el central queda solo atrás.'],
      [9, 80, 'Abierto en su raya deja un hueco grande entre él y el central.'],
    ],
  },
  '1321-perdiendo': {
    paso: 1, ficha: 'LI',
    situacion: 'Vamos perdiendo, quedan diez minutos y el rival se metió atrás.',
    bien: 'Pasa a jugar de extremo: abre la cancha y mete gente en campo rival.',
    mal: [
      [34, 71, 'Cuidarse atrás no sirve ahora: con el central y el arquero alcanza.'],
      [27, 45, 'Por dentro se junta con los medios y el rival no tiene que abrirse.'],
    ],
  },
  '1321-ganando': {
    paso: 1, ficha: 'DC',
    situacion: 'Vamos ganando por uno, quedan pocos minutos y el 5 tiene el balón.',
    bien: 'Baja con el bloque: el equipo queda corto y el centro, cerrado.',
    mal: [
      [50, 24, 'Esperando arriba deja al rival jugar con uno más.'],
      [26, 53, 'Irse a la banda deja libre el centro, que es lo que hay que cerrar.'],
    ],
  },
  '1321-senales-presion': {
    paso: 2, ficha: 'DC',
    situacion: 'El arquero rival la jugó a un costado, con el 2.',
    bien: 'Es la señal: sale a apretar tapando la vuelta al arquero. La raya hace el resto.',
    mal: [
      [64, 28, 'El 3 está lejos del balón, y el 2 queda libre para elegir.'],
      [36, 41, 'Esperar es dejar pasar la señal: contra la raya es cuando hay que apretar.'],
    ],
  },
  '1321-corner-contra': {
    tipo: 'ubica', paso: 4, ficha: 'DC',
    situacion: 'Córner en contra: va a patear el 6.',
    bien: 'Afuera del área obliga al rival a dejar a alguien atrás, y nos da una salida.',
    mal: [
      [26, 86, 'Si baja él también, el rival puede atacar con todos y no tenemos salida.'],
      [50, 32, 'Tan lejos, el despeje no le llega.'],
    ],
  },
  '1321-repliegue': {
    paso: 1, ficha: 'CT',
    situacion: 'Perdimos el balón arriba y nos salen tres contra el central.',
    bien: 'Retrocede de frente y cerrando el medio: gana segundos para que vuelvan los demás.',
    mal: [
      [33, 53, 'Si sale al balón, quedan dos rivales solos frente al arco.'],
      [74, 65, 'Irse con el 6 abre el centro, que es el camino más corto al gol.'],
    ],
  },
  '1321-saque-banda': {
    paso: 1, ficha: 'MD',
    situacion: 'Saque de banda a favor. El medio izquierdo viene a pedirla corta.',
    bien: 'Uno viene y el otro pica a la espalda del defensa: el rival no puede tapar las dos.',
    mal: [
      [22, 59, 'Si vienen los dos a pedirla corta, traen sus marcas y no queda espacio.'],
      [64, 55, 'Se aleja del saque y deja una sola opción, fácil de tapar.'],
    ],
  },
  'del-presion-1321': {
    paso: 1, ficha: 'DC',
    situacion: 'El arquero rival tiene el balón y queremos que salga hacia el 2, donde está nuestra gente.',
    bien: 'Corre en curva y tapa el pase al 3: solo le queda salir por el 2.',
    mal: [
      [40, 11, 'Ahí tapa al 2 y le abre la salida por el 3, justo al revés de lo que buscamos.'],
      [32, 35, 'Tan lejos no obliga a nada: el arquero elige con calma.'],
    ],
  },

  // ───────────────────────────── 1-2-3-1 ─────────────────────────────
  sistema: {
    tipo: 'ubica', paso: 0, ficha: 'MC',
    situacion: 'Así nos paramos en el 1-2-3-1. Falta uno.',
    bien: 'Por dentro, entre los dos volantes: une a la defensa con el delantero.',
    mal: [
      [50, 20, 'Arriba ya está el delantero. Falta quien ordene por dentro.'],
      [50, 84, 'Con tres atrás el medio queda vacío y se rompen los triángulos.'],
    ],
  },
  amplitud: {
    paso: 1, ficha: 'VI',
    situacion: 'Recuperamos el balón y estamos todos apretados en el centro.',
    bien: 'Pisando la raya obliga al rival a estirarse, y aparecen huecos por dentro.',
    mal: [
      [28, 53, 'A medio camino, un rival lo marca y sigue tapando el centro.'],
      [22, 85, 'Hacia atrás no abre la cancha: el rival sigue junto.'],
    ],
  },
  apoyos: {
    paso: 2, ficha: 'MC',
    situacion: 'Con el 5 encima, el medio centro le pasa al volante derecho.',
    bien: 'Pasa y sigue hacia adelante, a un espacio nuevo: deja atrás al 5 y vuelve a ser opción.',
    mal: [
      [62, 70, 'Hacia atrás no deja atrás al 5 y el ataque no avanza.'],
      [35, 55, 'Se va al lado contrario del balón y deja solo al que la recibió.'],
    ],
  },
  pared: {
    paso: 4, ficha: 'VD',
    situacion: 'Salió la pared: el volante la recibió a la espalda de su marcador.',
    bien: 'Va hacia el arco en diagonal: de frente puede tirar o centrar.',
    mal: [
      [93, 12, 'En el rincón se queda sin ángulo para tirar.'],
      [91, 52, 'Si frena y vuelve, el marcador que eliminó se recupera.'],
    ],
  },
  bascular: {
    paso: 1, ficha: 'VD',
    situacion: 'El rival abre el balón al 4, por nuestra izquierda.',
    bien: 'Se desliza hacia adentro con todo el equipo: no quedan huecos por el centro.',
    mal: [
      [88, 61, 'Quedarse con el 6 abre un hueco por dentro. Ese lado se deja libre a propósito.'],
      [68, 45, 'Adelantado rompe la línea y deja espacio a su espalda.'],
    ],
  },
  cobertura: {
    paso: 4, ficha: 'VI',
    situacion: 'El 4 superó al volante, y el defensa izquierdo sale a taparlo.',
    bien: 'Corre a ocupar el lugar que dejó el defensa. Eso es la permuta.',
    mal: [
      [9, 74, 'Dos sobre el mismo rival: si lo pasan, nadie cubre atrás.'],
      [26, 42, 'Si se queda arriba después de que lo pasan, atrás somos uno menos.'],
    ],
  },
  salida: {
    paso: 1, ficha: 'DI',
    situacion: 'Saque de arco nuestro. El 7 se queda arriba para presionar.',
    bien: 'Abierto al costado, el 7 no alcanza a tapar a los dos defensas.',
    mal: [
      [38, 92, 'Pegado al arquero, el 7 tapa a los dos con una sola carrera.'],
      [28, 67, 'Tan arriba queda entre rivales, y el arquero pierde el pase corto.'],
    ],
  },
  'tercer-hombre': {
    paso: 3, ficha: 'VI',
    situacion: 'El medio centro recibió de frente y sin marca.',
    bien: 'Rompe hacia el arco por el hueco de la defensa: ahí va el pase filtrado.',
    mal: [
      [7, 36, 'Por la raya no aprovecha el hueco, que está por dentro.'],
      [27, 61, 'Viene a pedirla al pie cuando hay que atacar el espacio de adelante.'],
    ],
  },
  'cambio-orientacion': {
    paso: 4, ficha: 'VD',
    situacion: 'Cambiamos de lado y el volante derecho recibió con campo libre.',
    bien: 'Ataca de inmediato hacia el arco, antes de que el rival cruce la cancha.',
    mal: [
      [71, 49, 'Por dentro va al encuentro de los rivales que vienen llegando.'],
      [92, 61, 'Volver atrás les da tiempo de ordenarse y se pierde la ventaja.'],
    ],
  },
  doblar: {
    paso: 1, ficha: 'DD',
    situacion: 'El volante derecho tiene el balón y enfrente a su marcador, el 6.',
    bien: 'Pasa por fuera a toda velocidad: el 6 queda solo contra dos.',
    mal: [
      [66, 41, 'Por dentro le tapa al volante el espacio hacia donde va a conducir.'],
      [58, 77, 'Si no sube, sigue siendo uno contra uno.'],
    ],
  },
  relevos: {
    paso: 2, ficha: 'MC',
    situacion: 'El defensa derecho subió al ataque y dejó un hueco atrás.',
    bien: 'Baja a ocupar ese puesto. Si uno sube, otro baja.',
    mal: [
      [65, 33, 'Si sube él también, nadie cubre el hueco y la contra entra sola.'],
      [32, 55, 'Cubre un lado que ya está cuidado. El hueco quedó a la derecha.'],
    ],
  },
  'tras-perdida': {
    paso: 4, ficha: 'MC',
    situacion: 'El rival salió de la presión: el balón ya lo tiene el 4.',
    bien: 'Vuelve hacia el propio arco y por dentro: primero se cierra el centro.',
    mal: [
      [26, 24, 'Seguir corriendo detrás del balón deja abierto el centro.'],
      [84, 64, 'Volver por la banda deja libre el centro, que es lo primero que se cierra.'],
    ],
  },
  'presion-alta': {
    paso: 1, ficha: 'DC',
    situacion: 'El arquero rival la juega con el 2, que dejamos libre a propósito.',
    bien: 'Corre en curva: aprieta al 2 y le tapa la vuelta hacia el otro lado.',
    mal: [
      [12, 25, 'Llegando por fuera le deja libre el arquero y todo el otro lado.'],
      [66, 21, 'Irse hacia el 3 le da tiempo al 2, que es quien tiene el balón.'],
    ],
  },
  rotaciones: {
    paso: 2, ficha: 'VD',
    situacion: 'El delantero bajó a pedirla y se llevó a su marca, el 3.',
    bien: 'Ataca en diagonal el hueco que dejó el 3.',
    mal: [
      [93, 30, 'Por la raya no aprovecha el hueco, que está por dentro.'],
      [74, 57, 'Si viene él también a pedirla, nadie ataca el espacio que quedó.'],
    ],
  },
  atraer: {
    paso: 4, ficha: 'VD',
    situacion: 'Juntamos rivales en el centro y el volante derecho recibió solo en la banda.',
    bien: 'Avanza con campo libre hacia el arco. Para eso atrajimos al rival por dentro.',
    mal: [
      [67, 39, 'Por dentro vuelve a donde juntamos a los rivales.'],
      [91, 61, 'Volver atrás les da tiempo de ordenarse y se pierde la ventaja.'],
    ],
  },
  contraataque: {
    paso: 3, ficha: 'VI',
    situacion: 'Robamos, y el delantero aguanta el balón de espaldas.',
    bien: 'Sale disparado por su banda: abre la cancha y el rival no alcanza a cubrir todo.',
    mal: [
      [33, 53, 'Se junta con el delantero y un mismo rival puede tapar a los dos.'],
      [25, 75, 'Atrás se quedan los defensas. La contra necesita a los volantes arriba.'],
    ],
  },
  inferioridad: {
    paso: 1, ficha: 'DI',
    situacion: 'Nos pillan mal parados: tres rivales contra nuestros dos defensas.',
    bien: 'Retrocede junto a su compañero y por dentro: gana tiempo y protege el centro.',
    mal: [
      [37, 54, 'Si sale a quitar y lo pasan, el otro defensa queda solo contra todos.'],
      [20, 70, 'Abrirse con el 4 regala el centro, que es lo primero que se protege.'],
    ],
  },
  corner: {
    paso: 1, ficha: 'VI',
    situacion: 'Córner desde la derecha. El delantero va al primer palo y el medio centro, al punto penal.',
    bien: 'Le toca el segundo palo: así atacamos tres zonas distintas.',
    mal: [
      [74, 9, 'Al primer palo ya va el delantero: dos en el mismo lugar se estorban.'],
      [31, 32, 'Para el rebote ya se queda otro, y el segundo palo no lo ataca nadie.'],
    ],
  },
  'pos-arquero': {
    tipo: 'ubica', paso: 2, ficha: 'AR',
    situacion: 'Todo nuestro equipo subió a atacar.',
    bien: 'Adelantado, al borde del área: llega a cortar las pelotas largas.',
    mal: [
      [50, 95, 'En la línea deja un hueco enorme detrás de los defensas: ahí cae la pelota larga.'],
      [50, 67, 'Tan afuera, un tiro por arriba termina en gol.'],
    ],
  },
  'pos-defensas': {
    tipo: 'ubica', paso: 2, ficha: 'DD',
    situacion: 'El defensa izquierdo salió a marcar al 7, que tiene el balón.',
    bien: 'Un paso más atrás y cerca: si el 7 pasa a su compañero, él lo espera.',
    mal: [
      [67, 59, 'Más adelante que su compañero no cubre: si el 7 gira, queda solo frente al arquero.'],
      [86, 78, 'Abierto en la banda está muy lejos para ayudar.'],
    ],
  },
  'pos-bandas': {
    paso: 2, ficha: 'VI',
    situacion: 'El medio centro abre el balón al volante derecho, que se va hacia el fondo.',
    bien: 'Cierra en diagonal y llega al segundo palo.',
    mal: [
      [8, 22, 'Abierto en la raya no llega si viene el centro, y falta gente en el área.'],
      [27, 60, 'Volver es para cuando perdemos el balón. Ahora hay que llegar al área.'],
    ],
  },
  'pos-medio': {
    paso: 4, ficha: 'MC',
    situacion: 'El 6 le quita el balón al volante derecho.',
    bien: 'Vuelve al centro, delante de los defensas: es su escudo.',
    mal: [
      [71, 49, 'Irse detrás de la pelota deja a los defensas sin escudo.'],
      [28, 54, 'El balón está al otro lado: ahí no protege a nadie.'],
    ],
  },
  'pos-delantero': {
    paso: 3, ficha: 'DC',
    situacion: 'El medio centro tiene el balón y el delantero está parado entre los dos defensas.',
    bien: 'Amaga y pica a la espalda del defensa: recibe de frente al arco.',
    mal: [
      [35, 40, 'Bajar otra vez no sorprende. El espacio está a la espalda de los defensas.'],
      [81, 28, 'En la banda se aleja del arco y suelta a los defensas que tenía ocupados.'],
    ],
  },
  'arq-mano-a-mano': {
    tipo: 'ubica', paso: 2, ficha: 'AR',
    situacion: 'El 7 se va solo hacia el arco con el balón.',
    bien: 'Sale a achicar por el camino entre el balón y el arco: cada paso le tapa más arco.',
    mal: [
      [50, 96, 'En la línea, el 7 ve el arco entero y elige dónde patear.'],
      [32, 91, 'Cargado a un costado le deja abierto el otro palo.'],
    ],
  },
  'arq-saque': {
    tipo: 'ubica', paso: 3, ficha: 'AR',
    situacion: 'El arquero ya sacó y el volante derecho tiene el balón.',
    bien: 'Al borde del área es el pase de vuelta si presionan al volante.',
    mal: [
      [50, 96, 'Metido en el arco no es opción de pase: el equipo pierde la salida hacia atrás.'],
      [66, 69, 'Tan lejos deja el arco solo: basta con perder un balón.'],
    ],
  },
  'def-uno-contra-uno': {
    paso: 1, ficha: 'DI',
    situacion: 'El 7 viene de frente con el balón.',
    bien: 'Se acerca y frena a un metro y medio: cerca para molestar, lejos para que no lo pasen.',
    mal: [
      [29, 53, 'Si llega pasado, el 7 lo elimina con un toque.'],
      [50, 82, 'Tan lejos no lo frena: el 7 avanza hasta tener el tiro.'],
    ],
  },
  'def-anticipo': {
    paso: 3, ficha: 'DI',
    situacion: 'El 5 le da un pase flojo al 7.',
    bien: 'Pase flojo es la señal: anticipa por delante y roba antes de que el 7 controle.',
    mal: [
      [34, 85, 'Retroceder le regala el control y el giro al 7.'],
      [26, 69, 'Se aleja del 7 y lo deja recibir solo, de frente al arco.'],
    ],
  },
  'mc-lineas-pase': {
    paso: 2, ficha: 'MC',
    situacion: 'El balón pasa del 5 al 6, y los dos buscan al 7, su delantero.',
    bien: 'Se mueve con el balón y queda en la línea entre el 6 y el 7.',
    mal: [
      [73, 43, 'Si sale a perseguir el balón, abre el pase al 7.'],
      [36, 63, 'Queda tapando el lado donde ya no está el balón.'],
    ],
  },
  'mc-girar': {
    paso: 2, ficha: 'MC',
    situacion: 'El 5 le vino encima al medio centro, que la devuelve de primera a un defensa.',
    bien: 'Se mueve al otro lado, al hueco que dejó el 5 cuando salió a presionarlo.',
    mal: [
      [28, 64, 'En ese mismo lado el 5 lo sigue tapando.'],
      [45, 81, 'Baja a la línea de los defensas y nadie queda por delante para recibir.'],
    ],
  },
  'ban-encarar': {
    paso: 2, ficha: 'VD',
    situacion: 'El volante derecho encara al 3 a velocidad y amaga hacia adentro.',
    bien: 'Sale por fuera con un toque largo: el 3 quedó cargado hacia el otro lado.',
    mal: [
      [71, 46, 'Hacia adentro va el amague: por ahí lo esperan el 3 y la ayuda.'],
      [90, 59, 'Si frena y vuelve, le da tiempo a la ayuda para llegar.'],
    ],
  },
  'ban-lado-lejano': {
    paso: 2, ficha: 'VD',
    situacion: 'El volante izquierdo corre hacia el fondo para centrar.',
    bien: 'Cierra en diagonal al segundo palo, y llega corriendo.',
    mal: [
      [94, 24, 'Si se queda abierto, el centro cae en el segundo palo y no hay nadie.'],
      [71, 55, 'Si espera atrás, no llega a terminar la jugada.'],
    ],
  },
  'del-area': {
    paso: 2, ficha: 'DC',
    situacion: 'El delantero se había alejado de su marca y el volante levanta la cabeza para centrar.',
    bien: 'Pica al primer palo por delante del defensa: ese cambio de dirección es el desmarque.',
    mal: [
      [24, 11, 'A esa zona llega el otro volante. Si nadie ataca el primer palo, la defensa no se mueve.'],
      [50, 37, 'Se sale del área justo cuando viene el centro.'],
    ],
  },
  'del-pivote': {
    paso: 3, ficha: 'DC',
    situacion: 'El delantero aguantó el balón y lo descarga al medio centro, que llega de frente.',
    bien: 'Toca y gira hacia el arco: vuelve a ser opción adelante.',
    mal: [
      [71, 37, 'Hacia la banda ya está el volante, y el área queda sin nadie.'],
      [34, 34, 'Se aleja del balón y del arco: el medio queda sin pase adelante.'],
    ],
  },
};
