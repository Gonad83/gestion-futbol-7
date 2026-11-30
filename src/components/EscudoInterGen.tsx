import { ESCUDOS, NOSOTROS } from '../lib/programaInterGen';

/** Escudo de un equipo del Inter Generaciones; sin imagen, sus iniciales. */
export default function Escudo({ equipo, size }: { equipo?: string; size: number }) {
  const palabras = (equipo ?? '').replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean);
  const iniciales = !equipo ? '?' : (palabras.length > 1 ? palabras[0][0] + palabras[1][0] : palabras[0].slice(0, 2)).toUpperCase();
  const yo = equipo === NOSOTROS;
  const logo = equipo ? ESCUDOS[equipo] : undefined;
  if (logo) {
    return (
      <img src={logo} alt="" aria-hidden loading="lazy" width={size} height={size}
        className="rounded-full object-cover shrink-0" style={{ width: size, height: size, background: '#0a0e14' }} />
    );
  }
  return (
    <span aria-hidden className="rounded-full flex items-center justify-center font-headline font-black shrink-0"
      style={{
        width: size, height: size, fontSize: size * 0.36,
        background: yo ? 'linear-gradient(135deg, #44f3a9, #00d68f)' : equipo ? '#262a31' : 'rgba(255,255,255,0.05)',
        color: yo ? '#003822' : equipo ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.35)',
        boxShadow: yo ? '0 0 16px rgba(68,243,169,0.35)' : undefined,
      }}>
      {iniciales}
    </span>
  );
}
