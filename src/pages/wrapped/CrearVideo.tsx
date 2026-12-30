import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { VideoWrapped } from '../../components/VideoWrapped';
import type { Escena } from './escenasVideo';
import { crearVideo, puedeCrearVideo } from './video';

interface Props {
  /** Se leen una sola vez, al abrir. */
  escenas: () => Escena[];
  audio: 'video' | 'video-equipo';
  archivo: string;
  /** Para dejarlo en el perfil; sin esto solo se descarga o comparte. */
  guardar?: (video: Blob) => Promise<void>;
  cerrar: () => void;
  /** Cuando el celular no puede crear video: se ofrece la imagen de siempre. */
  compartirImagen: () => void;
}

/** Crea el video, lo guarda en el perfil si corresponde y lo deja listo para compartir. */
export function CrearVideo({ escenas, audio, archivo, guardar, cerrar, compartirImagen }: Props) {
  const [avance, setAvance] = useState(0);
  const [video, setVideo] = useState<Blob | null>(null);
  const [guardado, setGuardado] = useState<'no' | 'si' | 'error'>('no');
  const [falla, setFalla] = useState('');
  const datos = useRef({ escenas, audio, guardar });

  useEffect(() => {
    const control = new AbortController();
    (async () => {
      try {
        if (!(await puedeCrearVideo())) throw new Error('Este navegador no puede crear el video. Ábrelo en Chrome o Safari actualizado.');
        const d = datos.current;
        const listo = await crearVideo(d.escenas(), d.audio, setAvance, control.signal);
        if (control.signal.aborted) return;
        setVideo(listo);
        if (!d.guardar) return;
        const ok = await d.guardar(listo).then(() => true, () => false);
        if (!control.signal.aborted) setGuardado(ok ? 'si' : 'error');
      } catch (e) {
        if (!control.signal.aborted) setFalla((e as Error).message || 'No se pudo crear el video.');
      }
    })();
    return () => control.abort();
  }, []);

  useEffect(() => {
    // En captura: si no, Escape cerraría también la historia que está detrás.
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [cerrar]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Video del Wrapped" className="fixed inset-0 z-[70] overflow-y-auto text-white" style={{ background: '#0a0e14' }}>
      <button type="button" onClick={cerrar} aria-label="Cerrar" className="absolute right-3 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer z-[1]" style={{ top: 'calc(env(safe-area-inset-top) + 10px)', background: '#262a31' }}><X size={20} /></button>
      <div className="min-h-full flex flex-col items-center justify-center gap-4 px-5 pt-16 pb-8">
        {video ? (
          <>
            <VideoWrapped video={video} archivo={archivo} />
            {guardar && <p role="status" className="text-sm text-white/70 text-center">
              {guardado === 'si' ? 'Quedó guardado en el perfil.' : guardado === 'error' ? 'No se pudo guardar en el perfil. Guárdalo en tu celular.' : 'Guardando en el perfil…'}
            </p>}
          </>
        ) : falla ? (
          <>
            <p role="alert" className="text-center max-w-sm">{falla}</p>
            <button type="button" onClick={compartirImagen} className="btn-primary">Compartir como imagen</button>
          </>
        ) : (
          <>
            <p role="status" className="font-headline text-2xl font-black text-center">Creando el video…</p>
            <div className="w-full max-w-xs h-2 rounded-full overflow-hidden" style={{ background: '#262a31' }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance * 100)}>
              <div className="h-full" style={{ width: `${avance * 100}%`, background: '#44f3a9' }} />
            </div>
            <p className="text-sm text-white/70 text-center">No cierres esta pantalla.</p>
          </>
        )}
      </div>
    </div>
  );
}
