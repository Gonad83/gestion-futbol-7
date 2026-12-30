/**
 * Fotografía una lámina tal como se ve en la app, para ponerla en el video. Se arma con
 * los mismos componentes fuera de la vista, y se copia a canvas lo que el navegador
 * calculó: posición de cada letra, colores, fotos. Así el video no puede verse distinto.
 *
 * No es un copiador de páginas general: entiende lo que usan las láminas (texto, fondos
 * lisos, bordes, círculos, fotos). Si una lámina usa algo nuevo, hay que agregarlo aquí.
 */
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { leerFoto } from '../../lib/tarjetaImagen';
import type { Lamina } from './Reproductor';
import './captura.css';

export const ANCHO = 720;
export const ALTO = 1280;
type Fotos = Map<string, ImageBitmap | null>;

/** Un pedazo de la lámina que entra por su cuenta. */
export interface Pieza { imagen: HTMLCanvasElement; x: number; y: number; espera: number; entra: 'sube' | 'crece' | 'zoom' }
export interface Captura {
  fondo: string;
  tinta: string;
  cancha: HTMLCanvasElement | null;
  retrato: Pieza | null;
  piezas: Pieza[];
  /** Números que suben desde cero. */
  cuentas: { valor: number; x: number; y: number; font: string; color: string; pieza: number; paso: number }[];
  /** Píxeles del video por píxel de la app. */
  escala: number;
}

const CRECEN = '.we-caras .wr-foto, .we-ficha';

function lienzo(ancho: number, alto: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(ancho));
  c.height = Math.max(1, Math.ceil(alto));
  return c;
}

function pintarTexto(ctx: CanvasRenderingContext2D, nodo: Text, cs: CSSStyleDeclaration, origen: DOMRect) {
  const texto = nodo.data;
  if (!texto.trim()) return;
  const padre = nodo.parentElement!;
  ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  ctx.fillStyle = cs.color;
  const { fontBoundingBoxAscent: sube, fontBoundingBoxDescent: baja } = ctx.measureText('Hg');
  const base = (r: DOMRect) => r.top - origen.top + (r.height - sube - baja) / 2 + sube;
  const rango = document.createRange();

  // Nombre cortado con puntos suspensivos.
  if (cs.textOverflow === 'ellipsis' && padre.scrollWidth > padre.clientWidth) {
    rango.selectNodeContents(nodo);
    let corto = texto.trim();
    while (corto.length > 1 && ctx.measureText(corto + '…').width > padre.clientWidth) corto = corto.slice(0, -1);
    const r = rango.getClientRects()[0];
    ctx.fillText(corto + '…', padre.getBoundingClientRect().left - origen.left, base(r));
    return;
  }

  const primera = getComputedStyle(padre, '::first-letter').textTransform === 'uppercase' && padre.firstChild === nodo ? texto.search(/\S/) : -1;
  // Con espacio entre letras se dibuja letra a letra: no todos los canvas saben hacerlo.
  const trozos = cs.letterSpacing !== 'normal' && parseFloat(cs.letterSpacing) !== 0 ? /\S/gu : /\S+/g;
  for (const m of texto.matchAll(trozos)) {
    // Una palabra más ancha que la pantalla puede venir partida en dos líneas.
    const partes: [number, number][] = [];
    rango.setStart(nodo, m.index); rango.setEnd(nodo, m.index + m[0].length);
    if (rango.getClientRects().length > 1) for (let i = 0; i < m[0].length; i++) partes.push([m.index + i, m.index + i + 1]);
    else partes.push([m.index, m.index + m[0].length]);
    for (const [a, b] of partes) {
      rango.setStart(nodo, a); rango.setEnd(nodo, b);
      const r = rango.getBoundingClientRect();
      let t = texto.slice(a, b);
      const inicioDePalabra = a === 0 || /\s/.test(texto[a - 1]);
      if (cs.textTransform === 'uppercase') t = t.toUpperCase();
      else if (a === primera || (cs.textTransform === 'capitalize' && inicioDePalabra)) t = t.charAt(0).toUpperCase() + t.slice(1);
      ctx.fillText(t, r.left - origen.left, base(r));
    }
  }
}

function contorno(ctx: CanvasRenderingContext2D, r: DOMRect, cs: CSSStyleDeclaration, origen: DOMRect, metido = 0) {
  const radio = (v: string) => Math.max(0, (v.endsWith('%') ? (parseFloat(v) / 100) * r.width : parseFloat(v) || 0) - metido);
  const w = Math.max(0, r.width - metido * 2), h = Math.max(0, r.height - metido * 2);
  const tope = Math.min(w, h) / 2;
  ctx.beginPath();
  ctx.roundRect(r.left - origen.left + metido, r.top - origen.top + metido, w, h,
    [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Math.min(tope, radio(v))));
}

const seVe = (color: string) => color !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(color);

function pintar(ctx: CanvasRenderingContext2D, el: Element, origen: DOMRect, fotos: Fotos, raiz = true) {
  if (!raiz && el.matches(CRECEN)) return; // va en su propia pieza
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || el.matches('.sr-only, .wr-numero')) return;
  const r = el.getBoundingClientRect();
  ctx.save();
  ctx.globalAlpha *= Number(cs.opacity);
  if (cs.display !== 'contents') {
    if (seVe(cs.backgroundColor)) { contorno(ctx, r, cs, origen); ctx.fillStyle = cs.backgroundColor; ctx.fill(); }
    const anillo = cs.boxShadow.match(/^(.+?\)) 0px 0px 0px ([\d.]+)px inset$/);
    if (anillo) { const g = Number(anillo[2]); contorno(ctx, r, cs, origen, g / 2); ctx.strokeStyle = anillo[1]; ctx.lineWidth = g; ctx.stroke(); }
    const borde = parseFloat(cs.borderTopWidth) || 0;
    if (borde) { contorno(ctx, r, cs, origen, borde / 2); ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = borde; ctx.stroke(); }
    if (cs.overflowX === 'hidden' && cs.textOverflow !== 'ellipsis') { contorno(ctx, r, cs, origen, borde); ctx.clip(); }
  }
  if (el instanceof HTMLImageElement) {
    const foto = fotos.get(el.src);
    if (foto) {
      const k = Math.max(r.width / foto.width, r.height / foto.height);
      const w = r.width / k, h = r.height / k;
      ctx.drawImage(foto, (foto.width - w) / 2, (foto.height - h) / 2, w, h, r.left - origen.left, r.top - origen.top, r.width, r.height);
    }
  }
  for (const hijo of el.childNodes) {
    if (hijo instanceof Text) pintarTexto(ctx, hijo, cs, origen);
    else if (hijo instanceof Element) pintar(ctx, hijo, origen, fotos, false);
  }
  ctx.restore();
}

/** Recorta un elemento en su propio canvas, con aire alrededor para letras que se asoman. */
function recorte(el: Element, marco: DOMRect, escala: number, fotos: Fotos, aire = 14): Omit<Pieza, 'espera' | 'entra'> {
  const r = el.getBoundingClientRect();
  const origen = new DOMRect(r.left - aire, r.top - aire, r.width + aire * 2, r.height + aire * 2);
  const imagen = lienzo(origen.width * escala, origen.height * escala);
  const ctx = imagen.getContext('2d')!;
  ctx.scale(escala, escala);
  pintar(ctx, el, origen, fotos);
  return { imagen, x: (origen.left - marco.left) * escala, y: (origen.top - marco.top) * escala };
}

function lineasDeCancha(svg: SVGElement) {
  const imagen = lienzo(ANCHO, ALTO);
  const ctx = imagen.getContext('2d')!;
  const cs = getComputedStyle(svg);
  const k = Math.max(ANCHO / 400, ALTO / 800);
  ctx.translate((ANCHO - 400 * k) / 2, (ALTO - 800 * k) / 2);
  ctx.scale(k, k);
  ctx.globalAlpha = Number(cs.opacity);
  ctx.strokeStyle = cs.stroke;
  ctx.lineWidth = parseFloat(cs.strokeWidth) || 3;
  for (const f of svg.children) {
    const n = (a: string) => Number(f.getAttribute(a));
    const p = new Path2D(f.getAttribute('d') ?? undefined);
    if (f.tagName === 'circle') p.arc(n('cx'), n('cy'), n('r'), 0, Math.PI * 2);
    ctx.stroke(p);
  }
  return imagen;
}

/** Arma las láminas de a una; `cerrar` al terminar. */
export function abrirEstudio() {
  const caja = document.createElement('div');
  caja.className = 'wr-captura';
  caja.setAttribute('aria-hidden', 'true');
  caja.inert = true;
  document.body.appendChild(caja);
  const root = createRoot(caja);
  const fotos: Fotos = new Map();

  return {
    async capturar(l: Lamina, cancha: (t: Lamina['trazo']) => React.ReactNode): Promise<Captura> {
      flushSync(() => root.render(
        <div key={l.id} className={`wr-marco wr-${l.tono}`}>
          {l.fondo ? <span className="wr-retrato">{l.fondo}</span> : cancha(l.trazo)}
          <section className={`wr-lamina ${l.fondo ? 'wr-abajo' : ''}`}>{l.contenido}</section>
        </div>,
      ));
      const marcoEl = caja.firstElementChild as HTMLElement;
      const seccion = marcoEl.querySelector<HTMLElement>('.wr-lamina')!;
      // Si una lámina tiene mucho texto, se mira en un celular un poco más grande.
      let ancho = 400;
      const medir = () => { caja.style.width = `${ancho}px`; caja.style.height = `${(ancho * ALTO) / ANCHO}px`; };
      for (medir(); ancho < 640 && seccion.scrollHeight > seccion.clientHeight + 1; ) { ancho += 20; medir(); }
      const escala = ANCHO / ancho;
      const marco = marcoEl.getBoundingClientRect();

      await Promise.all([...new Set([...marcoEl.querySelectorAll('img')].map((i) => i.src))].filter((u) => !fotos.has(u)).map(async (u) => fotos.set(u, await leerFoto(u))));

      const cs = getComputedStyle(marcoEl);
      const piezas: Pieza[] = [];
      const cuentas: Captura['cuentas'] = [];
      [...seccion.children].forEach((hijo, i) => {
        const espera = Math.min(i, 3) * 0.12;
        for (const n of hijo.matches('.wr-numero') ? [hijo] : hijo.querySelectorAll('.wr-numero')) {
          const visible = n.firstElementChild!, e = getComputedStyle(n), r = visible.getBoundingClientRect();
          const medida = document.createElement('canvas').getContext('2d')!;
          medida.font = `${e.fontWeight} ${e.fontSize} ${e.fontFamily}`;
          const { fontBoundingBoxAscent: a, fontBoundingBoxDescent: d } = medida.measureText('0');
          cuentas.push({
            valor: Number(n.querySelector('.sr-only')!.textContent), color: e.color, pieza: piezas.length,
            // Lo que avanza cada cifra: en la app todas ocupan lo mismo.
            paso: (r.width / visible.textContent!.length) * escala,
            font: `${e.fontWeight} ${parseFloat(e.fontSize) * escala}px ${e.fontFamily}`,
            x: (r.left - marco.left) * escala, y: (r.top - marco.top + (r.height - a - d) / 2 + a) * escala,
          });
        }
        piezas.push({ ...recorte(hijo, marco, escala, fotos), espera, entra: 'sube' });
        for (const c of hijo.matches(CRECEN) ? [] : hijo.querySelectorAll(CRECEN)) {
          const n = Number(getComputedStyle(c).getPropertyValue('--n')) || 0;
          piezas.push({ ...recorte(c, marco, escala, fotos), espera: c.matches('.we-ficha') ? n * 0.09 + 0.2 : n * 0.045, entra: 'crece' });
        }
      });
      const dibujo = marcoEl.querySelector<SVGElement>('svg.wr-cancha');
      const retrato = marcoEl.querySelector('.wr-retrato')?.firstElementChild;
      return {
        fondo: cs.backgroundColor, tinta: cs.color, escala, piezas, cuentas,
        cancha: dibujo && lineasDeCancha(dibujo),
        retrato: retrato ? { ...recorte(retrato, marco, escala, fotos, 0), espera: 0, entra: 'zoom' } : null,
      };
    },
    cerrar() {
      root.unmount();
      caja.remove();
      fotos.forEach((f) => f?.close());
    },
  };
}
