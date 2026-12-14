/**
 * Cobro de cancha por correo, después de cada partido (equipos que cobran por
 * partido o mixto; ver supabase/migrations/20261213_cobro_por_partido.sql).
 *
 * pg_cron la llama todos los días a las 13:00 UTC (job cobro-partido-diario)
 * con el header x-cron-token; sin ese token no hace nada.
 *
 *   1. Deja al día la lista de cobro de los partidos jugados en los últimos
 *      8 días (sincronizar_cobro_partido): quienes confirmaron deben la cancha.
 *   2. Primer aviso: a quien jugó y no ha pagado, el día siguiente del partido.
 *   3. Segundo y último aviso: unos 3 días después, si sigue debiendo.
 *   4. Al dueño del equipo le llega un resumen de quién sigue debiendo.
 *
 * Un jugador recibe un solo correo por día aunque deba varios partidos (se
 * listan todos). Respeta el interruptor aviso_cobro_partido de Ajustes y el
 * "recibe correos" de cada jugador.
 *
 * Opciones del cuerpo:
 *   simular: true → no envía nada, devuelve a quién le escribiría.
 *   prueba:  true → envía un solo correo de muestra al dueño de cada equipo, sin marcar nada.
 */
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SITIO = 'https://miclubpro.cl';
const ZONA = 'America/Santiago';
const HOSTS_DE_PAGO = ['mercadopago.cl', 'mercadopago.com', 'mpago.la', 'mpago.li', 'flow.cl'];
const MAX_AVISOS = 2;
const HORAS = 60 * 60 * 1000;
/** El primer aviso sale cuando el partido terminó hace al menos esto. */
const ESPERA_PRIMER_AVISO = 6 * HORAS;
/** Entre el primer y el segundo aviso (el cron corre una vez al día). */
const ESPERA_SEGUNDO_AVISO = 60 * HORAS;
const VENTANA_DIAS = 8;
const LEXEND = `'Lexend','Helvetica Neue',Arial,sans-serif`;

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

const escapar = (valor: unknown) =>
  String(valor ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const clp = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;

function linkDePago(link: unknown) {
  try {
    const url = new URL(String(link ?? ''));
    const permitido = url.protocol === 'https:'
      && HOSTS_DE_PAGO.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
    return permitido ? url.toString() : '';
  } catch {
    return '';
  }
}

function urlDeImagen(link: unknown) {
  try {
    const url = new URL(String(link ?? ''));
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function fechaCorta(fecha: string) {
  const texto = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONA }).format(new Date(fecha));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

interface Deuda { fila: string; match_id: string; fecha: string; lugar: string; monto: number; pagado: number; saldo: number; avisos: number; toca: boolean }
interface Marca { equipo: string; logo: string }

/* ── Plantillas ──────────────────────────────────────────────────────────── */

function marco(marca: Marca, contenido: string, preheader: string) {
  const escudo = marca.logo
    ? `<td width="62" valign="middle"><img src="${escapar(marca.logo)}" width="50" height="50" alt="" style="display:block;width:50px;height:50px;border-radius:12px;border:0;"></td>`
    : '';
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head>
<body style="margin:0;padding:0;background:#10141a;font-family:'Manrope','Helvetica Neue',Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapar(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#10141a;">
<tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#1c2026;border-radius:24px;overflow:hidden;">
    <tr><td style="height:4px;font-size:0;line-height:4px;background:#ffd08b;background-image:linear-gradient(90deg,#ffd08b,#44f3a9);">&nbsp;</td></tr>
    <tr><td style="padding:18px 28px;background:#0a0e14;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${escudo}
        <td valign="middle">
          <p style="margin:0;color:#ffffff;font-family:${LEXEND};font-size:17px;font-weight:700;">${escapar(marca.equipo)}</p>
          <p style="margin:3px 0 0;color:rgba(255,255,255,0.45);font-size:12px;">Cobro de cancha</p>
        </td>
      </tr></table>
    </td></tr>${contenido}
    <tr><td style="padding:18px 28px;background:#0a0e14;color:rgba(255,255,255,0.4);font-size:11px;line-height:1.5;">
      ${escapar(marca.equipo)} · Enviado con <a href="${SITIO}" style="color:#44f3a9;text-decoration:none;">miclubpro.cl</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

const filaPartido = (d: Deuda) => `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:rgba(255,255,255,0.8);font-size:14px;">
              ⚽ ${escapar(fechaCorta(d.fecha))}${d.lugar ? `<br><span style="color:rgba(255,255,255,0.45);font-size:12px;">${escapar(d.lugar)}</span>` : ''}
              ${d.pagado > 0 ? `<br><span style="color:#44f3a9;font-size:12px;">Ya abonaste ${clp(d.pagado)}</span>` : ''}
            </td>
            <td align="right" style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:#ffffff;font-family:${LEXEND};font-size:16px;font-weight:700;white-space:nowrap;">${clp(d.saldo)}</td>
          </tr>`;

function plantillaJugador(nombre: string, deudas: Deuda[], marca: Marca, pago: string, ultimo: boolean) {
  const total = deudas.reduce((s, d) => s + d.saldo, 0);
  const varias = deudas.length > 1;
  const titulo = ultimo ? 'Último recordatorio de la cancha' : varias ? 'Te quedaron canchas pendientes' : 'Te quedó pendiente la cancha';
  const mensaje = ultimo
    ? 'Todavía no registramos tu pago. Con la cancha pagada a tiempo el equipo no tiene que poner plata de su bolsillo.'
    : varias
      ? 'Gracias por jugar. Estos partidos todavía no aparecen pagados:'
      : 'Gracias por jugar. Tu parte de la cancha todavía no aparece pagada:';
  const estiloBoton = `display:block;padding:16px;border-radius:14px;background:#44f3a9;background-image:linear-gradient(135deg,#44f3a9,#00d68f);color:#003822;font-family:${LEXEND};font-size:16px;font-weight:700;text-decoration:none;text-align:center;`;
  const primerPartido = deudas[0]?.match_id ?? '';
  const botones = pago
    ? `<a href="${escapar(pago)}" style="${estiloBoton}">Pagar ${clp(total)}</a>
       <a href="${SITIO}/profile?partido=${encodeURIComponent(primerPartido)}#comprobante" style="display:block;margin-top:10px;padding:14px;border-radius:14px;background:#262a31;color:#9acbff;font-size:14px;font-weight:700;text-decoration:none;text-align:center;">Ya transferí: subir comprobante</a>`
    : `<a href="${SITIO}/profile?partido=${encodeURIComponent(primerPartido)}#comprobante" style="${estiloBoton}">Subir mi comprobante</a>`;
  const contenido = `
    <tr><td align="center" style="padding:34px 28px 26px;background:#181c22;background-image:radial-gradient(circle at 50% 0%,rgba(255,208,139,0.18),rgba(24,28,34,0) 70%);">
      <p style="margin:0 0 10px;color:rgba(255,255,255,0.5);font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;">${varias ? `${deudas.length} partidos` : 'Tu parte'}</p>
      <p style="margin:0;color:#ffd08b;font-family:${LEXEND};font-size:52px;line-height:1;font-weight:900;">${clp(total)}</p>
      <p style="margin:14px 0 0;color:#ffffff;font-family:${LEXEND};font-size:19px;font-weight:700;">${escapar(titulo)}</p>
    </td></tr>
    <tr><td style="padding:24px 28px 8px;">
      <p style="margin:0 0 8px;color:#ffffff;font-family:${LEXEND};font-size:17px;font-weight:700;">Hola ${escapar(nombre)} 👋</p>
      <p style="margin:0;color:rgba(255,255,255,0.7);font-size:15px;line-height:1.6;">${mensaje}</p>
    </td></tr>
    <tr><td style="padding:6px 28px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${deudas.map(filaPartido).join('')}
      </table>
    </td></tr>
    <tr><td style="padding:8px 28px 10px;">${botones}</td></tr>${varias ? `
    <tr><td style="padding:6px 28px 0;color:rgba(255,255,255,0.6);font-size:13px;line-height:1.5;"><strong style="color:#9acbff;">Puedes ir abonando:</strong> no tiene que ser todo de una vez.</td></tr>` : ''}
    <tr><td style="padding:16px 28px 24px;color:rgba(255,255,255,0.35);font-size:12px;line-height:1.5;">¿Ya pagaste en efectivo? No hagas nada: tu capitán lo marca en la app. ¿No jugaste? Avísale para que te saque de la lista.</td></tr>`;
  const asunto = `${ultimo ? 'Último aviso: ' : ''}${varias ? `Canchas pendientes (${clp(total)})` : `Cancha del ${fechaCorta(deudas[0].fecha).toLowerCase()}: ${clp(total)}`} — ${marca.equipo}`;
  return { asunto: asunto.replace(/[\r\n]+/g, ' '), html: marco(marca, contenido, `${clp(total)} · ${marca.equipo}`) };
}

function plantillaCapitan(deudores: { nombre: string; deudas: Deuda[] }[], marca: Marca) {
  const total = deudores.reduce((s, d) => s + d.deudas.reduce((t, x) => t + x.saldo, 0), 0);
  const filas = deudores.map((d) => {
    const suma = d.deudas.reduce((t, x) => t + x.saldo, 0);
    const partidos = d.deudas.map((x) => fechaCorta(x.fecha).split(',')[0] + ' ' + new Date(x.fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', timeZone: ZONA })).join(' · ');
    return `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:#ffffff;font-size:14px;font-weight:700;">${escapar(d.nombre)}<br><span style="color:rgba(255,255,255,0.45);font-size:12px;font-weight:400;">${escapar(partidos)}</span></td>
            <td align="right" style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:#fca5a5;font-family:${LEXEND};font-size:15px;font-weight:700;white-space:nowrap;">${clp(suma)}</td>
          </tr>`;
  }).join('');
  const contenido = `
    <tr><td style="padding:28px 28px 8px;">
      <p style="margin:0 0 6px;color:#ffffff;font-family:${LEXEND};font-size:19px;font-weight:700;">Resumen de canchas por cobrar</p>
      <p style="margin:0;color:rgba(255,255,255,0.65);font-size:14px;line-height:1.6;">Hoy les recordamos por correo a ${deudores.length} jugador${deudores.length === 1 ? '' : 'es'}. En total faltan <strong style="color:#ffd08b;">${clp(total)}</strong>.</p>
    </td></tr>
    <tr><td style="padding:6px 28px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filas}
      </table>
    </td></tr>
    <tr><td style="padding:6px 28px 26px;">
      <a href="${SITIO}/finance" style="display:block;padding:15px;border-radius:14px;background:#262a31;color:#44f3a9;font-family:${LEXEND};font-size:15px;font-weight:700;text-decoration:none;text-align:center;">Ver en Caja → Canchas</a>
    </td></tr>`;
  return { asunto: `Canchas por cobrar: ${clp(total)} — ${marca.equipo}`.replace(/[\r\n]+/g, ' '), html: marco(marca, contenido, `${deudores.length} deben ${clp(total)}`) };
}

/* ── Handler ─────────────────────────────────────────────────────────────── */

serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const token = req.headers.get('x-cron-token') ?? '';
    const { data: valido } = await db.from('cron_tokens').select('nombre').eq('nombre', 'cobro-partido').eq('token', token).maybeSingle();
    if (!token || !valido) return json({ error: 'No autorizado' }, 401);

    const cuerpo = await req.json().catch(() => ({}));
    const simular = cuerpo.simular === true;
    const prueba = cuerpo.prueba === true;

    const ahora = Date.now();
    const desde = new Date(ahora - VENTANA_DIAS * 24 * HORAS).toISOString();
    const hasta = new Date(ahora - ESPERA_PRIMER_AVISO).toISOString();

    const { data: equipos, error: errEquipos } = await db.from('team_settings')
      .select('id, team_name, owner_id, logo_url, payment_link, payment_button_enabled, aviso_cobro_partido, modo_cobro')
      .in('modo_cobro', ['partido', 'mixto']);
    if (errEquipos) throw errEquipos;

    const resumen: unknown[] = [];

    for (const equipo of equipos ?? []) {
      const nombreEquipo = String(equipo.team_name || 'MiClubPro');
      if (equipo.aviso_cobro_partido === false && !prueba) { resumen.push({ equipo: nombreEquipo, omitido: 'Aviso apagado en Ajustes' }); continue; }

      const { data: partidos, error: errPartidos } = await db.from('matches')
        .select('id, date, location, status, event_type')
        .eq('team_id', equipo.id).gte('date', desde).lte('date', hasta)
        .neq('status', 'Cancelado').neq('event_type', 'Recreacional');
      if (errPartidos) throw errPartidos;
      if (!partidos?.length) continue;

      // La lista de cobro siempre al día con quienes confirmaron.
      for (const p of partidos) {
        const { error } = await db.rpc('sincronizar_cobro_partido', { p_match: p.id });
        if (error) console.error('sincronizar_cobro_partido', p.id, error.message);
      }

      const partidoPorId = new Map(partidos.map((p) => [p.id, p]));
      const { data: cobros, error: errCobros } = await db.from('pagos_partido')
        .select('id, match_id, player_id, monto, pagado, estado, avisos, ultimo_aviso_at')
        .in('match_id', partidos.map((p) => p.id)).eq('estado', 'Pendiente');
      if (errCobros) throw errCobros;

      const porJugador = new Map<string, Deuda[]>();
      for (const c of cobros ?? []) {
        const saldo = Math.max(0, Number(c.monto) - Number(c.pagado));
        if (saldo <= 0) continue;
        const ultimo = c.ultimo_aviso_at ? new Date(c.ultimo_aviso_at).getTime() : 0;
        const toca = c.avisos === 0 || (c.avisos < MAX_AVISOS && ahora - ultimo >= ESPERA_SEGUNDO_AVISO);
        const p = partidoPorId.get(c.match_id)!;
        const lista = porJugador.get(c.player_id) ?? [];
        lista.push({ fila: c.id, match_id: c.match_id, fecha: p.date, lugar: p.location ?? '', monto: Number(c.monto), pagado: Number(c.pagado), saldo, avisos: c.avisos, toca });
        porJugador.set(c.player_id, lista);
      }
      // Solo se escribe a quien tiene al menos un partido al que le toca aviso.
      const aEscribir = [...porJugador.entries()].filter(([, ds]) => ds.some((d) => d.toca));
      if (aEscribir.length === 0) { resumen.push({ equipo: nombreEquipo, enviados: 0 }); continue; }

      const { data: jugadores, error: errJug } = await db.from('players')
        .select('id, name, email, notify').in('id', aEscribir.map(([id]) => id));
      if (errJug) throw errJug;
      const jugadorPorId = new Map((jugadores ?? []).map((j) => [j.id, j]));

      const marca: Marca = { equipo: nombreEquipo, logo: urlDeImagen(equipo.logo_url) };
      const pago = equipo.payment_button_enabled ? linkDePago(equipo.payment_link) : '';
      let correoDueno = '';
      if (equipo.owner_id) {
        const { data: dueno } = await db.auth.admin.getUserById(equipo.owner_id);
        correoDueno = dueno?.user?.email ?? '';
      }
      const remitente = `${nombreEquipo.replace(/[<>"\r\n]/g, '').slice(0, 60)} <cuotas@miclubpro.cl>`;

      const avisos: { jugador: string; email: string; deudas: Deuda[]; ultimo: boolean; filas: string[] }[] = [];
      const deudores: { nombre: string; deudas: Deuda[] }[] = [];
      for (const [id, deudas] of aEscribir) {
        const j = jugadorPorId.get(id);
        if (!j) continue;
        deudas.sort((a, b) => a.fecha.localeCompare(b.fecha));
        deudores.push({ nombre: j.name, deudas });
        if (!j.email || j.notify === false) continue;
        const ultimo = deudas.filter((d) => d.toca).every((d) => d.avisos >= MAX_AVISOS - 1);
        avisos.push({ jugador: j.name, email: String(j.email).trim().toLowerCase(), deudas, ultimo, filas: deudas.filter((d) => d.toca).map((d) => d.fila) });
      }

      if (simular) {
        resumen.push({ equipo: nombreEquipo, destinatarios: avisos.map((a) => ({ nombre: a.jugador, partidos: a.deudas.length, total: a.deudas.reduce((s, d) => s + d.saldo, 0), ultimo: a.ultimo })) });
        continue;
      }

      const armar = (a: typeof avisos[number], para: string, prefijo = '') => {
        const { asunto, html } = plantillaJugador(a.jugador, a.deudas, marca, pago, a.ultimo);
        return { from: remitente, to: [para], subject: prefijo + asunto, html, ...(correoDueno ? { reply_to: correoDueno } : {}) };
      };

      let correos;
      if (prueba) {
        if (!correoDueno || avisos.length === 0) { resumen.push({ equipo: nombreEquipo, error: 'Sin dueño con correo o sin deudas para mostrar' }); continue; }
        correos = [armar(avisos[0], correoDueno, '[PRUEBA] ')];
      } else {
        correos = avisos.map((a) => armar(a, a.email));
        if (correoDueno && deudores.length > 0) {
          const { asunto, html } = plantillaCapitan(deudores, marca);
          correos.push({ from: remitente, to: [correoDueno], subject: asunto, html });
        }
      }

      if (correos.length > 0) {
        const res = await fetch('https://api.resend.com/emails/batch', {
          method: 'POST',
          headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(correos),
        });
        if (!res.ok) {
          resumen.push({ equipo: nombreEquipo, enviados: 0, error: `Resend: ${(await res.text()).slice(0, 300)}` });
          continue;
        }
      }

      if (!prueba) {
        // Se marca el aviso también a quien no recibe correos, para no reintentar a diario.
        const marcadas = aEscribir.flatMap(([, ds]) => ds.filter((d) => d.toca));
        for (const d of marcadas) {
          await db.from('pagos_partido').update({ avisos: d.avisos + 1, ultimo_aviso_at: new Date().toISOString() }).eq('id', d.fila);
        }
      }
      resumen.push({ equipo: nombreEquipo, prueba, enviados: correos.length });
    }

    return json({ ok: true, resumen });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
