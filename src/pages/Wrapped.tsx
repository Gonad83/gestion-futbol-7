import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { cargarExtras, cargarTemporada, cargarVotos } from '../lib/api/temporada';
import type { ExtrasT } from '../lib/extras';
import { filasTarjeta, type DatosTemporada } from '../lib/temporada';
import { anioWrapped, armarWrapped, type VotoT } from '../lib/wrapped';
import { compartirImagen, dibujarTarjeta } from '../lib/tarjetaImagen';
import { aviso } from '../lib/avisos';
import { guardarVideo } from '../lib/api/videoWrapped';
import { CrearVideo } from './wrapped/CrearVideo';
import { escenasDe } from './wrapped/escenasVideo';
import { Historia } from './wrapped/Historia';

/**
 * Wrapped del año (/wrapped, con ?anio= opcional). Cada jugador ve el suyo; el
 * capitán además puede abrir el de cualquiera del plantel para compartírselo.
 */
export default function Wrapped() {
  const { playerProfile, teamId, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [parametros] = useSearchParams();
  const pedido = Number(parametros.get('anio'));
  const tope = anioWrapped();
  const anio = Number.isInteger(pedido) && pedido >= 2020 && pedido <= tope ? pedido : tope;

  const [datos, setDatos] = useState<DatosTemporada | null>(null);
  const [votos, setVotos] = useState<VotoT[]>([]);
  const [extras, setExtras] = useState<ExtrasT>();
  const [equipo, setEquipo] = useState('');
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [elegido, setElegido] = useState('');
  // Desde el perfil se llega con ?video=1, directo a crearlo.
  const [conVideo, setConVideo] = useState(parametros.get('video') === '1');

  useEffect(() => {
    if (!teamId) return;
    let vivo = true;
    Promise.all([
      cargarTemporada(teamId, new Date(anio, 0, 1).toISOString()),
      supabase.from('team_settings').select('team_name').eq('id', teamId).maybeSingle(),
    ])
      // Si los votos o lo demás no carga, el resto del Wrapped se muestra igual.
      .then(async ([d, e]) => [d, e, ...await Promise.all([
        cargarVotos(d.partidos.map((p) => p.id)).catch(() => []),
        cargarExtras(teamId, anio, d).catch(() => undefined),
      ])] as const)
      .then(([d, e, v, x]) => {
        if (!vivo) return;
        setVotos(v);
        setExtras(x);
        setDatos(d);
        setEquipo(e.data?.team_name || 'MiClubPro');
      })
      .catch(() => vivo && setError(true));
    return () => { vivo = false; };
  }, [teamId, anio, intento]);

  const id = (isAdmin && elegido) || playerProfile?.id || '';
  const jugador = datos?.jugadores.find((j) => j.id === id);
  const wrapped = useMemo(() => (datos && jugador ? armarWrapped(datos, jugador, anio, votos, extras) : null), [datos, jugador, anio, votos, extras]);
  const nombre = jugador ? jugador.nickname || jugador.name : '';
  const corto = jugador ? jugador.nickname || jugador.name.split(' ')[0] : '';
  const cerrar = useCallback(() => navigate('/dashboard'), [navigate]);

  const cerrarVideo = useCallback(() => setConVideo(false), []);
  const compartirComoImagen = async () => {
    if (!wrapped) return;
    try {
      const filas = filasTarjeta(wrapped.resumen);
      if (wrapped.votos.total) filas.splice(2, 0, { etiqueta: 'Votos de mis compañeros', valor: String(wrapped.votos.total) });
      const imagen = await dibujarTarjeta({ equipo, titulo: `Wrapped ${anio}`, destacado: nombre, bajada: wrapped.sello.nombre, foto: wrapped.foto, filas });
      const r = await compartirImagen(imagen, `wrapped-${anio}.png`, `${nombre}: Wrapped ${anio} en ${equipo}. ¡El ${anio + 1} va a ser mejor!`);
      if (r === 'descargada') aviso.ok('Imagen descargada: compártela en WhatsApp o Instagram.');
    } catch (e) {
      aviso.error('No se pudo crear la imagen: ' + (e as Error).message);
    }
  };

  const selector = isAdmin && datos ? (
    <label className="block text-sm font-semibold text-white/70">
      Ver el Wrapped de
      <select className="input-field bg-slate-900 mt-1.5" value={id} onChange={(e) => setElegido(e.target.value)}>
        {!jugador && <option value="">Elige un jugador</option>}
        {[...datos.jugadores].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
      </select>
    </label>
  ) : null;

  if (wrapped) {
    // Con otra key la historia parte de nuevo al cambiar de jugador.
    return (
      <>
        <Historia key={`${id}-${anio}`} wrapped={wrapped} nombre={nombre} corto={corto} equipo={equipo} detenida={conVideo} onCompartir={() => setConVideo(true)} onCerrar={cerrar} selector={selector} />
        {conVideo && teamId && <CrearVideo escenas={() => escenasDe(wrapped, nombre, equipo)} audio="video" archivo={`wrapped-${anio}.mp4`} guardar={(v) => guardarVideo(teamId, id, anio, v)} cerrar={cerrarVideo} compartirImagen={compartirComoImagen} />}
      </>
    );
  }

  return (
    <main className="min-h-screen bg-dark-bg flex flex-col items-center justify-center gap-5 px-6 text-center">
      {error ? (
        <>
          <p className="text-white">No se pudo cargar tu Wrapped. Revisa tu conexión.</p>
          <button type="button" className="btn-primary" onClick={() => { setError(false); setIntento((n) => n + 1); }}>Intentar de nuevo</button>
        </>
      ) : !datos && teamId ? (
        <p className="text-white/70" role="status">Repasando tu {anio}…</p>
      ) : (
        <>
          <h1 className="font-headline text-2xl font-black text-white">Wrapped {anio}</h1>
          {selector ?? <p className="text-white/70 max-w-sm">Tu cuenta no está vinculada a ningún jugador. Pídele a tu capitán que registre tu correo en la plantilla.</p>}
        </>
      )}
      {(error || datos || !teamId) && <button type="button" onClick={cerrar} className="h-11 px-4 text-sm font-bold text-white/70 cursor-pointer">Volver al inicio</button>}
    </main>
  );
}
