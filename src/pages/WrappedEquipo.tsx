import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { cargarExtras, cargarTemporada, cargarVotos } from '../lib/api/temporada';
import { aviso } from '../lib/avisos';
import { compartirImagen, dibujarTarjeta } from '../lib/tarjetaImagen';
import { anioWrapped } from '../lib/wrapped';
import { armarWrappedEquipo, filasEquipo, type WrappedEquipo as Datos } from '../lib/wrappedEquipo';
import { CrearVideo } from './wrapped/CrearVideo';
import { escenasEquipo } from './wrapped/escenasEquipo';
import { HistoriaEquipo } from './wrapped/HistoriaEquipo';

/** Wrapped de todo el equipo (/wrapped/equipo, con ?anio= opcional). Lo ve cualquiera del plantel. */
export default function WrappedEquipo() {
  const { playerProfile, teamId } = useAuth();
  const navigate = useNavigate();
  const [parametros] = useSearchParams();
  const pedido = Number(parametros.get('anio'));
  const tope = anioWrapped();
  const anio = Number.isInteger(pedido) && pedido >= 2020 && pedido <= tope ? pedido : tope;

  // undefined: cargando; null: ese año no hubo partidos.
  const [wrapped, setWrapped] = useState<Datos | null>();
  const [equipo, setEquipo] = useState('');
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [compartiendo, setCompartiendo] = useState(false);

  useEffect(() => {
    if (!teamId) return;
    let vivo = true;
    (async () => {
      const [d, e] = await Promise.all([
        cargarTemporada(teamId, new Date(anio, 0, 1).toISOString()),
        supabase.from('team_settings').select('team_name').eq('id', teamId).maybeSingle(),
      ]);
      // Si los votos o lo demás no carga, el resto se muestra igual.
      const [votos, extras] = await Promise.all([
        cargarVotos(d.partidos.map((p) => p.id)).catch(() => []),
        cargarExtras(teamId, anio, d).catch(() => undefined),
      ]);
      if (!vivo) return;
      setEquipo(e.data?.team_name || 'Nuestro equipo');
      setWrapped(armarWrappedEquipo(d, anio, votos, extras));
    })().catch(() => vivo && setError(true));
    return () => { vivo = false; };
  }, [teamId, anio, intento]);

  const [conVideo, setConVideo] = useState(false);
  const cerrarVideo = useCallback(() => setConVideo(false), []);
  const cerrar = useCallback(() => navigate('/dashboard'), [navigate]);

  const compartir = async () => {
    if (!wrapped) return;
    setCompartiendo(true);
    try {
      const imagen = await dibujarTarjeta({ equipo: 'El año del equipo', titulo: `Wrapped ${anio}`, destacado: equipo, bajada: 'Gracias a cada persona que se puso la camiseta', filas: filasEquipo(wrapped) });
      const r = await compartirImagen(imagen, `wrapped-equipo-${anio}.png`, `Así fue el ${anio} de ${equipo}. ¡El ${anio + 1} lo jugamos juntos!`);
      if (r === 'descargada') aviso.ok('Imagen descargada: compártela en el grupo.');
    } catch (e) {
      aviso.error('No se pudo crear la imagen: ' + (e as Error).message);
    } finally {
      setCompartiendo(false);
    }
  };

  if (wrapped) {
    return (
      <>
        <HistoriaEquipo wrapped={wrapped} equipo={equipo} compartiendo={compartiendo} conPersonal={!!playerProfile} detenida={conVideo} onVideo={() => setConVideo(true)} onCompartir={compartir} onCerrar={cerrar} />
        {conVideo && <CrearVideo escenas={() => escenasEquipo(wrapped, equipo)} audio="video-equipo" archivo={`wrapped-equipo-${anio}.mp4`} cerrar={cerrarVideo} compartirImagen={compartir} />}
      </>
    );
  }

  return (
    <main className="min-h-screen bg-dark-bg flex flex-col items-center justify-center gap-5 px-6 text-center">
      {error ? (
        <>
          <p className="text-white">No se pudo cargar el Wrapped del equipo. Revisa tu conexión.</p>
          <button type="button" className="btn-primary" onClick={() => { setError(false); setIntento((n) => n + 1); }}>Intentar de nuevo</button>
        </>
      ) : wrapped === undefined && teamId ? (
        <p className="text-white/70" role="status">Repasando el {anio} del equipo…</p>
      ) : (
        <>
          <h1 className="font-headline text-2xl font-black text-white">Wrapped {anio} del equipo</h1>
          <p className="text-white/70 max-w-sm">{teamId ? `Todavía no hay partidos jugados en ${anio}. Cuando los haya, aquí van a contar su historia.` : 'Tu cuenta no está vinculada a ningún equipo.'}</p>
        </>
      )}
      {(error || wrapped === null || !teamId) && <button type="button" onClick={cerrar} className="h-11 px-4 text-sm font-bold text-white/70 cursor-pointer">Volver al inicio</button>}
    </main>
  );
}
