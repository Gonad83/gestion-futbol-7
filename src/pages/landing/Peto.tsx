/** Peto de entrenamiento, el mismo motivo del video de la portada. El color sale de `color` en CSS. */
export default function Peto({ texto }: { texto?: string }) {
  return (
    <span className="peto" aria-hidden="true">
      <svg viewBox="0 0 40 44"><path d="M11 2c1 8 17 8 18 0l6 2c-1 8 1 12 4 15v21a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V19c3-3 5-7 4-15z" /></svg>
      {texto && <b>{texto}</b>}
    </span>
  );
}
