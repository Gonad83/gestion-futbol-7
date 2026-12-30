/**
 * Correo del Wrapped: la portada de un diario deportivo del que se imprimió un
 * solo ejemplar. Recibe los textos ya escapados; aparte para poder probarlo y
 * verlo sin enviarlo. El color de la portada depende del puesto del jugador.
 */
export interface DatosWrapped {
  teamName: string;
  anio: number;
  linea: 'arco' | 'defensa' | 'banda' | 'medio' | 'ataque';
  titular: string;
  sello: string;
  texto: string;
  gracias: string;
  mensaje: string;
  jugados: number;
  votos: number;
  goles: number;
  mvps: number;
  racha: number;
  puntos: boolean[]; // cada partido del año: si jugó
  momentos: { fecha: string; titulo: string; texto: string }[];
  socio: string; socioVeces: number;
  rival: string; rivalVeces: number;
  semanas: { fecha: string; votos: number }[]; // Jugador de la Semana
  semanasLider: boolean;
  lesion: { titulo: string; texto: string } | null;
  torneo: { titulo: string; texto: string } | null;
  ficha: { etiqueta: string; valor: string }[];
  metas: string[];
  foto: string; // https o vacío
}

const COLOR = {
  arco: ['#ffd08b', '#3a2500'],
  defensa: ['#9acbff', '#00263f'],
  banda: ['#44f3a9', '#003822'],
  medio: ['#cdbbff', '#25114f'],
  ataque: ['#ffb39c', '#4a1405'],
};

export function templateWrapped(d: DatosWrapped) {
  const [fondo, tinta] = COLOR[d.linea];
  const jugo = d.jugados > 0 || d.torneo !== null;
  const cifras = [
    d.jugados ? [d.jugados, d.jugados === 1 ? 'partido' : 'partidos'] : null,
    d.goles ? [d.goles, d.goles === 1 ? 'gol' : 'goles'] : null,
    d.votos ? [d.votos, d.votos === 1 ? 'voto de MVP' : 'votos de MVP'] : null,
    d.mvps ? [d.mvps, d.mvps === 1 ? 'vez MVP' : 'veces MVP'] : null,
    d.racha > 1 ? [d.racha, 'partidos seguidos'] : null,
  ].filter((c): c is [number, string] => c !== null).slice(0, 3);
  const seccion = (titulo: string, cuerpo: string) => `<tr><td style="padding:0 28px 30px;"><p style="margin:0 0 14px;color:${fondo};font-size:20px;line-height:1.2;font-weight:900;">${titulo}</p>${cuerpo}</td></tr>`;
  const parrafo = (t: string) => `<p style="margin:0 0 10px;color:#d5d9de;font-size:16px;line-height:1.55;">${t}</p>`;

  const gente = [
    d.socio ? `<strong style="color:#ffffff;">Tu dupla: ${d.socio}.</strong> Jugaron ${d.socioVeces} veces en el mismo equipo.` : '',
    d.rival ? `<strong style="color:#ffffff;">Tu clásico personal: ${d.rival}.</strong> ${d.rivalVeces} veces les tocó en equipos contrarios.` : '',
  ].filter(Boolean);

  const enlace = `https://miclubpro.cl/wrapped?anio=${d.anio}`;
  const boton = `&#9654;&#xFE0E;&nbsp; ${jugo ? 'Ver mi Wrapped' : 'Ver mi mensaje'}`;
  // La portada de la historia, como se ve en el celular. Los correos no reproducen
  // video: tocarla abre el Wrapped con música.
  const pantalla = `<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:330px;margin:0 auto 22px;background:#44f3a9;border:9px solid #10141a;border-radius:36px;border-collapse:separate;"><tr><td style="padding:16px 20px 24px;">
      <a href="${enlace}" style="display:block;color:#003822;text-decoration:none;">
        <span style="display:block;height:4px;margin:0 0 30px;border-radius:2px;background:#24a672;font-size:0;line-height:0;"><span style="display:block;width:18%;height:4px;border-radius:2px;background:#003822;"></span></span>
        ${d.foto ? `<img src="${d.foto}" width="180" height="180" alt="" style="display:block;width:180px;height:180px;object-fit:cover;border:5px solid #003822;border-radius:95px;margin:0 0 22px;">` : ''}
        <span style="display:block;margin:0 0 6px;color:#003822;font-size:15px;line-height:1.3;font-weight:700;">Wrapped ${d.anio}</span>
        <span style="display:block;margin:0 0 28px;color:#003822;font-size:32px;line-height:1.06;font-weight:900;letter-spacing:-1px;">${d.titular}</span>
        <span style="display:block;padding:15px 12px;border-radius:30px;background:#003822;color:#44f3a9;font-size:17px;line-height:1.2;font-weight:900;text-align:center;">${boton}</span>
      </a>
    </td></tr></table>`;

  return {
    subject: d.titular,
    html: `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#10141a;font-family:'Helvetica Neue',Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;">${jugo ? `${d.sello}. ${d.texto}` : 'Tu lugar en el equipo sigue ahí.'}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#10141a;"><tr><td align="center" style="padding:24px 10px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#1c2026;border-radius:20px;overflow:hidden;">
  <tr><td style="padding:22px 28px 30px;background:${fondo};color:${tinta};">
    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.1;font-weight:700;text-align:center;">El Diario de ${d.teamName}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 22px;border-top:3px solid ${tinta};border-bottom:1px solid ${tinta};"><tr>
      <td style="padding:7px 0;color:${tinta};font-size:12px;font-weight:700;">Resumen ${d.anio}</td>
      <td align="right" style="padding:7px 0;color:${tinta};font-size:12px;font-weight:700;">Un solo ejemplar: el tuyo</td>
    </tr></table>
    ${pantalla}
    ${jugo ? `<p style="margin:0;color:${tinta};font-size:17px;line-height:1.5;font-weight:600;">${d.texto}</p>`
      : `<p style="margin:0;color:${tinta};font-size:17px;line-height:1.5;font-weight:600;">Este año no coincidimos en la cancha, y pasa. Tu lugar en el equipo sigue siendo tuyo.</p>`}
  </td></tr>
  <tr><td style="padding:28px 28px 28px;">
    ${cifras.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;"><tr>
      ${cifras.map(([n, t]) => `<td valign="top" width="${Math.floor(100 / cifras.length)}%"><p style="margin:0;color:#ffffff;font-size:40px;line-height:1;font-weight:900;">${n}</p><p style="margin:6px 8px 0 0;color:#a9b0ba;font-size:13px;font-weight:700;">${t}</p></td>`).join('')}
    </tr></table>
    <p style="margin:0 0 8px;font-size:0;line-height:0;">${d.puntos.map((p) => `<span style="display:inline-block;width:12px;height:12px;margin:0 5px 6px 0;border-radius:6px;background:${p ? fondo : '#353b45'};"></span>`).join('')}</p>
    <p style="margin:0;color:#a9b0ba;font-size:13px;line-height:1.45;">Tu año, partido a partido. Los de color son los que jugaste.</p>` : parrafo('Todo gran regreso parte con un “confirmo”. Te esperamos.')}
  </td></tr>
  ${d.semanas.length ? `<tr><td style="padding:0 28px 30px;"><div style="padding:20px;border-radius:14px;background:#ffd700;color:#2e2500;">
    <p style="margin:0 0 10px;font-size:22px;line-height:1.15;font-weight:900;">Jugador de la Semana${d.semanas.length > 1 ? `, ${d.semanas.length} veces` : ''}</p>
    ${d.semanas.map((s) => `<p style="margin:0 0 4px;font-size:16px;line-height:1.45;font-weight:700;">${s.fecha}, con ${s.votos} ${s.votos === 1 ? 'voto' : 'votos'}</p>`).join('')}
    ${d.semanasLider ? '<p style="margin:10px 0 0;font-size:15px;line-height:1.45;">Nadie en el equipo lo ganó más veces que tú.</p>' : ''}
  </div></td></tr>` : ''}
  ${d.lesion ? seccion(d.lesion.titulo, parrafo(d.lesion.texto)) : ''}
  ${d.momentos.length ? seccion(d.momentos.length > 1 ? 'Fechas para guardar' : 'Una fecha para guardar', d.momentos.map((m) => `<p style="margin:0 0 14px;color:#d5d9de;font-size:16px;line-height:1.5;"><span style="color:#a9b0ba;font-size:14px;">${m.fecha.charAt(0).toUpperCase()}${m.fecha.slice(1)}</span><br><strong style="color:#ffffff;">${m.titulo}.</strong> ${m.texto}</p>`).join('')) : ''}
  ${d.torneo ? seccion(d.torneo.titulo, parrafo(d.torneo.texto)) : ''}
  ${gente.length ? seccion('Con quién y contra quién', gente.map(parrafo).join('')) : ''}
  ${d.ficha.length ? seccion('Tu ficha del año', d.ficha.map((f) => `<p style="margin:0 0 10px;color:#ffffff;font-size:16px;line-height:1.4;"><span style="color:#a9b0ba;font-size:14px;">${f.etiqueta}</span><br>${f.valor.charAt(0).toUpperCase()}${f.valor.slice(1)}</p>`).join('')) : ''}
  ${jugo ? seccion(`Si tu ${d.anio} tuviera un nombre: ${d.sello}`, parrafo(d.gracias)) : ''}
  ${seccion(`Tus desafíos para el ${d.anio + 1}`, d.metas.map((m) => `<p style="margin:0 0 8px;padding:12px 16px;border-radius:10px;background:#262a31;color:#ffffff;font-size:16px;line-height:1.4;font-weight:700;">${m}</p>`).join(''))}
  <tr><td style="padding:0 28px 32px;">
    ${jugo ? `<p style="margin:0 0 20px;color:#ffffff;font-size:22px;line-height:1.25;font-weight:900;">${d.mensaje}</p>` : ''}
    <a href="${enlace}" style="display:block;padding:17px;border-radius:30px;background:#44f3a9;color:#003822;font-size:17px;font-weight:900;text-decoration:none;text-align:center;">${boton}</a>
    ${jugo ? '<p style="margin:14px 0 0;color:#a9b0ba;font-size:14px;line-height:1.5;text-align:center;">Ábrelo con sonido. Al final puedes crear tu video y compartirlo.</p>' : ''}
  </td></tr>
  <tr><td align="center" style="padding:16px 28px;background:#0a0e14;color:#8d949e;font-size:12px;">${d.teamName} · miclubpro.cl</td></tr>
</table></td></tr></table>
</body></html>`,
  };
}
