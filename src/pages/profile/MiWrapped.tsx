import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Play } from 'lucide-react';
import { VideoWrapped } from '../../components/VideoWrapped';
import { aniosConVideo, leerVideo } from '../../lib/api/videoWrapped';
import { aviso } from '../../lib/avisos';
import { anioWrapped } from '../../lib/wrapped';

/** Los videos del Wrapped en el perfil: se ven y se comparten cuando uno quiera. */
export function MiWrapped({ playerId, teamId }: { playerId: string; teamId: number }) {
  const [anios, setAnios] = useState<number[] | null>(null);
  const [abierto, setAbierto] = useState<{ anio: number; video: Blob } | null>(null);
  const [cargando, setCargando] = useState(0);
  const actual = anioWrapped();

  useEffect(() => {
    let vivo = true;
    aniosConVideo(teamId, playerId).catch(() => []).then((a) => { if (vivo) setAnios(a); });
    return () => { vivo = false; };
  }, [teamId, playerId]);

  // Se baja recién al pedirlo: son varios MB y el perfil se abre seguido.
  const abrir = async (anio: number) => {
    setCargando(anio);
    try {
      setAbierto({ anio, video: await leerVideo(teamId, playerId, anio) });
    } catch {
      aviso.error('No se pudo cargar el video. Revisa tu conexión.');
    } finally {
      setCargando(0);
    }
  };

  if (!anios) return null;
  const fila = 'w-full h-12 px-4 rounded-full flex items-center justify-between text-sm font-bold cursor-pointer';
  return (
    <section className="rounded-[20px] p-4 space-y-3" style={{ background: '#181c22', border: '1px solid rgba(255,255,255,0.05)' }}>
      <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-soccer-green">Mi Wrapped</h2>
      {anios.map((a) => abierto?.anio === a ? <VideoWrapped key={a} video={abierto.video} archivo={`wrapped-${a}.mp4`} /> : (
        <button key={a} type="button" onClick={() => abrir(a)} disabled={cargando > 0} className={fila} style={{ background: '#ffd08b', color: '#3a2500' }}>
          Ver y compartir mi video {a} {cargando === a ? <Loader2 size={18} className="animate-spin" /> : <Play size={16} fill="currentColor" />}
        </button>
      ))}
      <Link to="/wrapped?video=1" className={`${fila} text-white`} style={{ background: '#262a31' }}>
        {anios.includes(actual) ? `Crear de nuevo el video ${actual}` : `Crear mi video ${actual}`} <Play size={16} />
      </Link>
    </section>
  );
}
