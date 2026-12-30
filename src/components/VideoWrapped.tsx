import { useEffect, useMemo } from 'react';
import { Download, Share2 } from 'lucide-react';
import { compartirArchivo, descargarArchivo } from '../lib/tarjetaImagen';
import { aviso } from '../lib/avisos';

/** El video ya creado, con los botones para mandarlo o bajarlo. */
export function VideoWrapped({ video, archivo }: { video: Blob; archivo: string }) {
  const url = useMemo(() => URL.createObjectURL(video), [video]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const compartir = async () => {
    // Va sin texto: con texto, algunas apps mandan solo el mensaje y botan el video.
    const r = await compartirArchivo(video, archivo);
    if (r === 'descargada') aviso.ok('Video descargado: súbelo desde tu galería a WhatsApp o Instagram.');
  };
  const boton = 'h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer';

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      <video src={url} controls playsInline autoPlay loop className="rounded-2xl bg-black max-w-full" style={{ height: 'min(62dvh, 640px)', aspectRatio: '9 / 16' }} />
      <div className="w-full max-w-sm space-y-3">
        <button type="button" onClick={compartir} className={`${boton} w-full`} style={{ background: '#44f3a9', color: '#003822' }}>
          <Share2 size={18} /> Compartir video
        </button>
        <button type="button" onClick={() => descargarArchivo(video, archivo)} className={`${boton} w-full text-white`} style={{ background: '#262a31' }}>
          <Download size={18} /> Guardar en el celular
        </button>
      </div>
    </div>
  );
}
