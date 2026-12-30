/** Correo del Wrapped. Recibe los textos ya escapados; aparte para poder probarlo y verlo sin enviarlo. */
export interface DatosWrapped {
  corto: string;
  teamName: string;
  anio: number;
  jugados: number;
  votos: number;
  goles: number;
  mvps: number;
  racha: number;
  sello: string;
  foto: string; // https o vacío
}

export function templateWrapped(d: DatosWrapped) {
  const cifras = [
    d.jugados ? [d.jugados, d.jugados === 1 ? 'partido' : 'partidos'] : null,
    d.goles ? [d.goles, d.goles === 1 ? 'gol' : 'goles'] : null,
    d.votos ? [d.votos, d.votos === 1 ? 'voto de MVP' : 'votos de MVP'] : null,
    d.mvps ? [d.mvps, d.mvps === 1 ? 'vez MVP' : 'veces MVP'] : null,
    d.racha > 1 ? [d.racha, 'partidos seguidos'] : null,
  ].filter((c): c is [number, string] => c !== null).slice(0, 3);
  const jugo = d.jugados > 0;

  return {
    subject: jugo ? `${d.corto}, tu ${d.anio} en la cancha está listo` : `${d.corto}, tu equipo te espera el ${d.anio + 1}`,
    html: `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#10141a;font-family:'Helvetica Neue',Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;">${jugo ? 'Tus partidos, tus votos y un gracias de todo el equipo.' : 'Tu lugar sigue ahí.'}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#10141a;"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#1c2026;border-radius:24px;overflow:hidden;">
  <tr><td style="padding:40px 32px 34px;background:#44f3a9;">
    ${d.foto ? `<img src="${d.foto}" width="120" height="120" alt="" style="display:block;width:120px;height:120px;border-radius:50%;border:5px solid #003822;object-fit:cover;margin:0 0 22px;">` : ''}
    <p style="margin:0 0 4px;color:#003822;font-size:15px;font-weight:700;">${d.teamName}, ${d.anio}</p>
    <p style="margin:0;color:#003822;font-size:32px;line-height:1.1;font-weight:900;letter-spacing:-1px;">${jugo ? `${d.corto}, este fue tu año en la cancha` : `${d.corto}, tu camiseta te está esperando`}</p>
  </td></tr>
  <tr><td style="padding:30px 32px 34px;">
    ${cifras.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr>
      ${cifras.map(([n, t]) => `<td valign="top" width="${Math.floor(100 / cifras.length)}%"><p style="margin:0;color:#ffffff;font-size:40px;line-height:1;font-weight:900;">${n}</p><p style="margin:6px 8px 0 0;color:#a9b0ba;font-size:13px;font-weight:700;">${t}</p></td>`).join('')}
    </tr></table>` : ''}
    ${jugo ? `<p style="margin:0 0 14px;color:#d5d9de;font-size:16px;line-height:1.6;">Si tu ${d.anio} tuviera un nombre, sería <strong style="color:#44f3a9;">${d.sello}</strong>.</p>
    <p style="margin:0 0 26px;color:#d5d9de;font-size:16px;line-height:1.6;">Gracias por cada pase, cada carrera y cada abrazo. Este equipo es mejor porque estás tú. Preparamos tu historia del año: ponle sonido y vívela.</p>`
    : `<p style="margin:0 0 26px;color:#d5d9de;font-size:16px;line-height:1.6;">Este año no coincidimos en la cancha, y pasa. Tu lugar en el equipo sigue siendo tuyo. Te dejamos un mensaje para partir el ${d.anio + 1}.</p>`}
    <a href="https://miclubpro.cl/wrapped?anio=${d.anio}" style="display:block;padding:17px;border-radius:30px;background:#44f3a9;color:#003822;font-size:17px;font-weight:900;text-decoration:none;text-align:center;">${jugo ? 'Vivir mi año' : 'Ver mi mensaje'}</a>
    <p style="margin:22px 0 0;color:#a9b0ba;font-size:14px;line-height:1.5;text-align:center;">El ${d.anio + 1} va a ser mejor. Nos vemos en la cancha.</p>
  </td></tr>
  <tr><td align="center" style="padding:16px 32px;background:#0a0e14;color:#7d848e;font-size:12px;">${d.teamName} · miclubpro.cl</td></tr>
</table></td></tr></table>
</body></html>`,
  };
}
