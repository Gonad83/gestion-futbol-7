/* Video que avanza con el scroll (motor compartido de las demos scroll-3d).
   Marcado:
     <section class="sv" data-cuadros="cuadros/" style="--pantallas:5">
       <div class="sv-escena">
         <canvas class="sv-lienzo"></canvas>                 ← el cuadro completo (fondo)
         <p class="sv-gigante" data-desde="0" data-hasta=".25">Moler</p>   ← letras detrás del producto (opcional)
         <canvas class="sv-lienzo sv-frente"></canvas>       ← el producto recortado, encima de las letras (opcional)
         <article class="sv-cap" data-desde="0" data-hasta=".25">…</article> …
         <div class="sv-carga"><span></span></div></div></section>
   El cuadro se elige según cuánto se recorrió la sección. Si cuadros.json trae "frente": true, la capa
   .sv-frente dibuja el mismo cuadro sin fondo: así las letras gigantes quedan entre el fondo y el producto.
   Cada capítulo y cada palabra gigante recibe --avance (0 a 1 dentro de su tramo) para animarse con CSS.

   Fluidez (24/11/2026). Dibujar un cuadro recién bajado obligaba al navegador a descomprimirlo en ese
   instante (~14 ms en un PC, más en un celular): eso trababa el scroll. Ahora:
   - Los cuadros se bajan como archivos y se descomprimen FUERA del hilo de la página (createImageBitmap),
     solo los que rodean la posición actual (ventana). Dibujar uno ya descomprimido toma ~3 ms.
   - Uno de cada 16 queda siempre listo en baja resolución (cuadros clave) como respaldo.
   - Si falta un cuadro (aún cargando, o un salto largo), se funde entre los dos más cercanos que sí están,
     en vez de saltar de uno a otro.
   - El video persigue al scroll con un resorte sin rebote: parte y frena suave.
   Con «reducir movimiento» no hay suavizado: cada capítulo muestra su cuadro fijo. */
(() => {
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Solo para pruebas (?sv-instantaneo): el video salta al cuadro del scroll sin perseguirlo.
  const instantaneo = new URLSearchParams(location.search).has('sv-instantaneo');
  // Cuadros descomprimidos alrededor de la posición (más hacia donde se va) y separación de los cuadros clave.
  const ADELANTE = 12, ATRAS = 6, CLAVE = 16, DECODIFICANDO_MAX = 4;
  // Rigidez del resorte que persigue al scroll: más alto = más pegado al dedo, más bajo = más «cine».
  const RESORTE = 9;

  // Descomprime un cuadro fuera del hilo de la página. `ancho` lo achica (cuadros clave).
  const decodificar = async (blob, ancho) => {
    if (window.createImageBitmap) {
      if (ancho) try { return await createImageBitmap(blob, { resizeWidth: ancho, resizeQuality: 'medium' }); } catch {}
      try { return await createImageBitmap(blob); } catch {}
    }
    const img = new Image(), url = URL.createObjectURL(blob);
    img.src = url;
    try { await img.decode(); } finally { URL.revokeObjectURL(url); }
    return img;
  };
  // Escribe una propiedad o clase solo si cambió: evita recalcular estilos en cada cuadro.
  const poner = (el, nombre, valor) => {
    const memoria = el._sv ??= {};
    if (memoria[nombre] === valor) return;
    memoria[nombre] = valor;
    if (typeof valor === 'boolean') el.classList.toggle(nombre, valor); else el.style.setProperty(nombre, valor);
  };

  document.querySelectorAll('.sv').forEach(async seccion => {
    const escena = seccion.querySelector('.sv-escena');
    const fondo = seccion.querySelector('.sv-lienzo:not(.sv-frente)');
    const frente = seccion.querySelector('.sv-frente');
    const tramos = [...seccion.querySelectorAll('.sv-cap, .sv-gigante')];
    const caps = tramos.filter(t => t.classList.contains('sv-cap'));
    const barra = seccion.querySelector('.sv-carga span');
    const base = seccion.dataset.cuadros.replace(/\/?$/, '/');
    // Sin cuadros (aún no hay video, o falló la carga) los capítulos siguen el scroll igual sobre un fondo de respaldo.
    let info = { total: 0 };
    // Sin caché: si se regeneran los cuadros (por ejemplo, al sumar la capa de adelante), la página lo sabe al tiro.
    try { info = await (await fetch(`${base}cuadros.json`, { cache: 'no-cache' })).json(); } catch { seccion.classList.add('sv-sin-video'); }

    const version = innerWidth < 768 && innerHeight > innerWidth ? 'movil' : 'escritorio';
    // Fracción de la sección en que el video llega a su último cuadro (1 = al final). Lo que sigue es «cierre».
    const videoHasta = Math.min(1, Math.max(0.1, Number(seccion.dataset.videoHasta) || 1));
    const total = info.total || 0;
    const capas = [{ lienzo: fondo, carpeta: `${base}${version}/` }];
    // "frente": "mascara" → la capa de adelante trae solo la silueta y se pinta con el cuadro del fondo.
    if (frente && info.frente) capas.push({ lienzo: frente, carpeta: `${base}frente/${version}/`, mascara: info.frente === 'mascara' });
    else if (frente) frente.hidden = true;
    for (const c of capas) {
      c.ctx = c.lienzo.getContext('2d');
      c.archivos = new Array(total);   // el cuadro tal como llegó (comprimido)
      c.ventana = new Map();           // cuadros descomprimidos cerca de la posición actual
      c.claves = new Map();            // uno de cada 16, en baja resolución, siempre listos
      c.pendientes = new Set();
      c.cache = new Map();
      c.dibujado = '';
    }
    if (capas.length > 1) seccion.classList.add('sv-con-frente');

    let actual = 0, vel = 0, direccion = 1, objetivo = 0, cola = null, pendiente = false, ultimo = 0;

    // ── Carga: primero uno de cada 16 y de cada 8 (todo el recorrido tiene algo pronto) y después
    // siempre el cuadro que falta más cerca de donde está mirando la persona.
    const estado = new Uint8Array(total); // 0 sin pedir, 1 pedido o resuelto
    const grueso = [];
    for (const paso of [total, CLAVE, 8]) for (let i = 0; i < total; i += paso || 1) grueso.push(i);
    if (total) grueso.push(total - 1);
    let turno = 0, resueltos = 0;
    const elegir = () => {
      while (turno < grueso.length) { const i = grueso[turno++]; if (!estado[i]) return i; }
      const centro = Math.round(objetivo);
      for (let d = 0; d < total; d++) {
        const a = centro + d * direccion, b = centro - d * direccion;
        if (a >= 0 && a < total && !estado[a]) return a;
        if (b >= 0 && b < total && !estado[b]) return b;
      }
      return -1;
    };
    // ?v= cambia cada vez que se regeneran los cuadros: así nunca se mezcla un cuadro viejo en caché con uno nuevo.
    const direccionDe = (c, i) => `${c.carpeta}${String(i + 1).padStart(4, '0')}.webp${info.version ? `?v=${info.version}` : ''}`;
    const cargarUno = async () => {
      const i = elegir();
      if (i < 0) return;
      estado[i] = 1;
      try {
        // Se piden juntas todas las capas del cuadro: el producto nunca queda desfasado del fondo.
        const archivos = await Promise.all(capas.map(c => fetch(direccionDe(c, i)).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })));
        if (i % CLAVE === 0 || i === total - 1) {
          const claves = await Promise.all(capas.map((c, k) => decodificar(archivos[k], c.mascara ? 0 : version === 'movil' ? 400 : 800)));
          capas.forEach((c, k) => c.claves.set(i, claves[k]));
        }
        capas.forEach((c, k) => { c.archivos[i] = archivos[k]; });
      } catch { /* cuadro perdido: se funde entre sus vecinos */ }
      resueltos++;
      if (barra) barra.style.transform = `scaleX(${resueltos / total})`;
      if (resueltos === total) seccion.classList.add('sv-cargado');
      mantener(); pedir(); cargarUno();
    };

    // ── Ventana de cuadros descomprimidos alrededor de la posición actual.
    let decodificando = 0;
    function mantener() {
      const centro = Math.round(actual);
      const desde = centro - (direccion > 0 ? ATRAS : ADELANTE), hasta = centro + (direccion > 0 ? ADELANTE : ATRAS);
      for (const c of capas) for (const [i, cuadro] of c.ventana) if (i < desde - 2 || i > hasta + 2) { c.ventana.delete(i); cuadro.close?.(); }
      for (let d = 0; d <= ADELANTE && decodificando < DECODIFICANDO_MAX; d++) {
        for (const i of d ? [centro + d * direccion, centro - d * direccion] : [centro]) {
          if (i < Math.max(0, desde) || i > Math.min(total - 1, hasta)) continue;
          for (const c of capas) {
            if (decodificando >= DECODIFICANDO_MAX) break;
            if (!c.archivos[i] || c.ventana.has(i) || c.pendientes.has(i)) continue;
            c.pendientes.add(i); decodificando++;
            decodificar(c.archivos[i]).then(cuadro => {
              // Si mientras tanto la persona se fue lejos, ese cuadro ya no sirve.
              if (Math.abs(i - Math.round(actual)) > ADELANTE + 2) cuadro.close?.(); else c.ventana.set(i, cuadro);
            }, () => { c.archivos[i] = null; }).finally(() => { c.pendientes.delete(i); decodificando--; mantener(); pedir(); });
          }
        }
      }
    }
    const tomar = (c, i) => c.ventana.get(i) || c.claves.get(i);
    // Un cuadro sirve cuando lo tienen TODAS las capas (si no, el producto quedaría desfasado del fondo).
    const listo = i => capas.every(c => tomar(c, i));

    // Ajusta los lienzos a la pantalla y recalcula las paradas de cada capítulo. En el celular, la barra del
    // navegador dispara «resize» al esconderse: solo se rehace el lienzo si de verdad cambió de tamaño.
    const ajustar = () => {
      for (const c of capas) {
        const ancho = c.lienzo.clientWidth, alto = c.lienzo.clientHeight;
        // No sirve un lienzo con más pixeles que el cuadro: solo hace más lento cada dibujo.
        const dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, 2, (version === 'movil' ? 1080 : 1920) / (ancho || 1)));
        const w = Math.round(ancho * dpr), h = Math.round(alto * dpr);
        if (!w || !h || (c.lienzo.width === w && c.lienzo.height === h)) continue;
        c.lienzo.width = w; c.lienzo.height = h;
        c.dibujado = '';
        c.cache.clear();
      }
      ubicarParadas();
      encajarPalabras();
      pedir();
    };

    // Cada palabra gigante debe caber entera a lo ancho: si no cabe, se achica su letra en proporción.
    const gigantes = [...seccion.querySelectorAll('.sv-gigante')];
    function encajarPalabras() {
      const ancho = escena.clientWidth * 0.94;
      const texto = document.createRange();
      for (const g of gigantes) {
        g.style.fontSize = '';
        texto.selectNodeContents(g);
        const usado = texto.getBoundingClientRect().width;
        if (usado > ancho) g.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(g).fontSize) * ancho / usado)}px`;
      }
    }

    // Rectángulo «cubriendo» el lienzo, como object-fit: cover. La máscara y los cuadros clave tienen menos
    // resolución pero la misma proporción, así que se estiran al mismo rectángulo.
    const rect = (c, img) => {
      const { width: w, height: h } = c.lienzo;
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const escala = Math.max(w / iw, h / ih);
      return [(w - iw * escala) / 2, (h - ih * escala) / 2, iw * escala, ih * escala];
    };
    // Capa con máscara: el cuadro del fondo recortado por la silueta, armado aparte (se guardan los 3 últimos).
    const compuesto = (c, j) => {
      const img = tomar(capas[0], j), silueta = tomar(c, j);
      const guardado = c.cache.get(j);
      if (guardado && guardado.img === img && guardado.silueta === silueta) return guardado.lienzo;
      let lienzo = guardado?.lienzo;
      if (!lienzo && c.cache.size >= 3) { const [viejo, reusado] = c.cache.entries().next().value; c.cache.delete(viejo); lienzo = reusado.lienzo; }
      lienzo ||= document.createElement('canvas');
      lienzo.width = c.lienzo.width; lienzo.height = c.lienzo.height;
      const ctx = lienzo.getContext('2d');
      const zona = rect(c, img);
      ctx.drawImage(img, ...zona);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(silueta, ...zona);
      ctx.globalCompositeOperation = 'source-over';
      c.cache.delete(j);
      c.cache.set(j, { lienzo, img, silueta });
      return lienzo;
    };
    // Dibuja la posición x (puede tener decimales): funde el cuadro listo de antes con el de después.
    // Así el video de 8 o 10 cuadros por segundo se ve continuo, y un cuadro que falta no produce un salto.
    const dibujar = x => {
      if (!total) return;
      let a = Math.floor(x), b = x > a ? Math.min(a + 1, total - 1) : a;
      while (a >= 0 && !listo(a)) a--;
      while (b < total && !listo(b)) b++;
      if (a < 0 && b >= total) return;
      if (a < 0) a = b;
      if (b >= total) b = a;
      let f = a === b ? 0 : Math.min(1, Math.max(0, (x - a) / (b - a)));
      if (f < 0.01) f = 0; else if (f > 0.99) { a = b; f = 0; }
      for (const c of capas) {
        // La marca distingue el cuadro nítido (ventana) del clave: cuando llega el nítido, se redibuja.
        const clave = `${a}${c.ventana.has(a) ? 'n' : 'c'}:${b}${c.ventana.has(b) ? 'n' : 'c'}:${f.toFixed(3)}`;
        if (c.dibujado === clave) continue;
        const { width: w, height: h } = c.lienzo;
        const pintar = (j, alfa) => {
          c.ctx.globalAlpha = alfa;
          if (c.mascara) c.ctx.drawImage(compuesto(c, j), 0, 0);
          else { const img = tomar(c, j); c.ctx.drawImage(img, ...rect(c, img)); }
        };
        c.ctx.clearRect(0, 0, w, h);
        // «lighter» suma ambos cuadros ya ponderados: es un fundido correcto también en los bordes transparentes.
        c.ctx.globalCompositeOperation = 'lighter';
        pintar(a, 1 - f);
        if (f) pintar(b, f);
        c.ctx.globalCompositeOperation = 'source-over';
        c.ctx.globalAlpha = 1;
        c.dibujado = clave;
      }
    };

    // Paradas: con data-paradas, al soltar el scroll cerca de un capítulo la página se acomoda en él
    // (scroll-snap «proximity», no obliga) y el video llega ahí reproduciéndose suave.
    // Un capítulo con data-ancla="cafes" da su id a la parada: así los enlaces #cafes bajan justo a ese capítulo.
    const paradas = 'paradas' in seccion.dataset || caps.some(c => c.dataset.ancla)
      ? [...caps, null].map(cap => {
          const marca = document.createElement('span');
          marca.className = 'sv-parada';
          marca.setAttribute('aria-hidden', 'true');
          if (cap?.dataset.ancla) marca.id = cap.dataset.ancla;
          seccion.append(marca);
          return marca;
        })
      : [];
    if (paradas.length && 'paradas' in seccion.dataset && !reducir) document.documentElement.classList.add('sv-con-paradas');
    // El recorrido se mide contra la escena (100svh), no contra la ventana: en el celular la ventana cambia
    // de alto cuando se esconde la barra del navegador y eso movía el video sin que nadie bajara.
    const recorridoTotal = () => seccion.offsetHeight - escena.offsetHeight;
    function ubicarParadas() {
      const recorrido = recorridoTotal();
      [...caps.map(c => Number(c.dataset.desde)), 1].forEach((d, k) => { if (paradas[k]) paradas[k].style.top = `${Math.round(d * recorrido)}px`; });
    }

    const progreso = () => {
      const recorrido = recorridoTotal();
      return recorrido > 0 ? Math.min(1, Math.max(0, -seccion.getBoundingClientRect().top / recorrido)) : 0;
    };

    function pedir() { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } }
    function cuadro(ahora) {
      pendiente = false;
      const dt = Math.min(0.05, ultimo ? (ahora - ultimo) / 1000 : 1 / 60);
      ultimo = ahora;
      const p = progreso();
      poner(seccion, '--p', p.toFixed(4));
      // Cada tramo (capítulo o palabra gigante) sabe si está activo y cuánto avanzó dentro de su rango.
      // El último tramo no lleva data-hasta: queda activo hasta el final.
      const enTramo = (t, x) => x >= Number(t.dataset.desde) && x < Number(t.dataset.hasta ?? 2);
      // Con movimiento reducido, cada capítulo muestra el cuadro de su inicio. Con data-video-hasta el video
      // termina antes del final de la sección y la escena sigue (último cuadro + movimiento de cámara).
      const capScroll = caps.find(c => enTramo(c, p)) || caps.at(-1);
      const pVideo = Math.min(1, (reducir && capScroll ? Number(capScroll.dataset.desde) : p) / videoHasta);
      // data-nitido: al detenerse, el video descansa en un cuadro entero (a medio camino se ven dos cuadros mezclados).
      const exacta = pVideo * Math.max(total - 1, 0);
      const meta = 'nitido' in seccion.dataset ? Math.round(exacta) : exacta;
      objetivo = meta;
      if (reducir || instantaneo) { actual = meta; vel = 0; }
      else {
        // El video persigue al scroll como un resorte sin rebote (amortiguamiento crítico): acelera y frena
        // suave. Tiene velocidad máxima (5 veces la real, o más si el salto es muy largo) para que una
        // bajada rápida se vea como el video reproduciéndose y no como un salto.
        if (meta !== actual) direccion = meta > actual ? 1 : -1;
        const antes = actual;
        let d = actual - meta;
        const tope = Math.max((info.fps || 10) * 5, Math.abs(d) * 1.5) * Math.E / RESORTE;
        d = Math.max(-tope, Math.min(tope, d));
        const cerca = actual - d, e = Math.exp(-RESORTE * dt), t = (vel + RESORTE * d) * dt;
        vel = (vel - RESORTE * t) * e;
        actual = cerca + (d + t) * e;
        // Sin pasarse de largo, y al llegar se queda quieto.
        if ((meta - antes > 0) === (actual > meta) || (Math.abs(meta - actual) < 0.01 && Math.abs(vel) < 0.2)) { actual = meta; vel = 0; }
      }
      mantener();
      dibujar(actual);
      // Títulos y palabras gigantes siguen al VIDEO (no al scroll): si se baja rápido, cambian cuando llega la imagen.
      // Pasado el video, los tramos siguen al scroll; --tras (0 a 1) mueve la cámara en esa parte final.
      let q = total > 1 && !reducir ? (actual / (total - 1)) * videoHasta : p;
      if (p > videoHasta && actual >= total - 1.05) {
        // El paso de «seguir al video» a «seguir al scroll» se alcanza de a poco: antes la cámara saltaba.
        cola = cola === null ? q : cola + (p - cola) * (1 - Math.exp(-dt * 10));
        if (Math.abs(p - cola) < 0.0005 || reducir || instantaneo) cola = p;
        q = cola;
      } else cola = null;
      poner(seccion, '--tras', Math.min(1, Math.max(0, (q - videoHasta) / (1 - videoHasta || 1))).toFixed(4));
      for (const t of tramos) {
        const desde = Number(t.dataset.desde), hasta = Math.min(Number(t.dataset.hasta ?? 1), 1);
        poner(t, 'is-activo', enTramo(t, q));
        poner(t, '--avance', Math.min(1, Math.max(0, (q - desde) / (hasta - desde || 1))).toFixed(4));
      }
      if (actual !== meta || (cola !== null && cola !== p)) pedir(); else ultimo = 0;
    }

    addEventListener('scroll', pedir, { passive: true });
    addEventListener('resize', ajustar);
    ajustar();
    for (let k = 0; k < 6; k++) cargarUno();
    // Las fuentes de Google llegan después: hay que volver a medir las palabras con la fuente real.
    document.fonts?.ready.then(encajarPalabras);
  });
})();
