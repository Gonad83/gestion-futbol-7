import { useEffect, type RefObject } from 'react';

/**
 * Un solo oyente de scroll para la parte de abajo de la portada:
 * - cada [data-avance] recibe --p, de 0 (asoma por abajo) a 1 (sale por arriba);
 * - la cabecera se oscurece mientras tiene debajo una sección [data-noche].
 * Con movimiento reducido no se escribe --p y el CSS usa su posición de reposo.
 */
export function useAvance(raiz: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const nodo = raiz.current;
    if (!nodo) return;
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const piezas = [...nodo.querySelectorAll<HTMLElement>('[data-avance]')];
    const noches = [...nodo.querySelectorAll<HTMLElement>('[data-noche]')];
    const nav = nodo.querySelector<HTMLElement>('.nav');
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      const alto = innerHeight;
      // Primero se lee todo y después se escribe, para no recalcular la página por cada pieza.
      const cajas = piezas.map(p => p.getBoundingClientRect());
      const deNoche = noches.some(n => { const c = n.getBoundingClientRect(); return c.top <= 34 && c.bottom > 34; });
      nav?.classList.toggle('de-noche', deNoche);
      if (quieto) return;
      cajas.forEach((c, i) => {
        if (c.bottom < -200 || c.top > alto + 200) return;
        piezas[i].style.setProperty('--p', Math.min(1, Math.max(0, (alto - c.top) / (alto + c.height))).toFixed(4));
      });
    };
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(medir); };
    medir();
    addEventListener('scroll', pedir, { passive: true });
    addEventListener('resize', pedir);
    return () => {
      cancelAnimationFrame(pedido);
      removeEventListener('scroll', pedir);
      removeEventListener('resize', pedir);
    };
  }, [raiz]);
}
