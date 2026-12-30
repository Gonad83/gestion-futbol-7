/**
 * Wrapped de fin de año: a cada jugador, un correo con su año y el enlace a /wrapped.
 *
 * La llaman:
 *   · pg_cron cada 28 de diciembre (header x-cron-token): todos los equipos con
 *     el interruptor aviso_wrapped prendido y al menos 5 partidos en el año.
 *   · el capitán desde Administrar (su sesión + team_id): solo su equipo.
 *
 * Cada jugador lo recibe una vez por año (tabla wrapped_enviados). No reciben
 * los inactivos ni quienes apagaron los correos.
 *
 * Opciones del cuerpo:
 *   simular: true → no envía nada, devuelve a quién le escribiría y con qué cifras.
 *   prueba: true  → solo a la ficha del capitán que lo pide; no queda registrado.
 *
 * Los cálculos son los mismos de la app (src/lib): el correo y la historia siempre coinciden.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cargarExtras, cargarTemporada, cargarVotos } from '../../../src/lib/temporadaDatos.ts';
import { anioWrapped, armarWrapped } from '../../../src/lib/wrapped.ts';
import { diaDe } from '../../../src/lib/extras.ts';
import { templateWrapped } from './plantilla.ts';

const MINIMO_PARTIDOS = 5;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const escapar = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function fotoSegura(link: unknown) {
  try {
    const url = new URL(String(link ?? ''));
    return url.protocol === 'https:' ? escapar(url.toString()) : '';
  } catch {
    return '';
  }
}

// deno-lint-ignore no-explicit-any
type Db = any;

/** Manda (o simula) el Wrapped de un equipo. `solo` limita a una ficha: la prueba del capitán. */
async function enviarEquipo(db: Db, equipo: { id: number; team_name: string | null }, anio: number, simular: boolean, solo?: string) {
  const datos = await cargarTemporada(db, equipo.id, new Date(anio, 0, 1).toISOString());
  const partidos = datos.partidos.filter((p) => new Date(p.date).getFullYear() === anio).length;
  if (!solo && partidos < MINIMO_PARTIDOS) return { equipo: equipo.team_name, omitido: `Solo ${partidos} partidos en ${anio}` };

  const [votos, extras, fichas, previos] = await Promise.all([
    cargarVotos(db, datos.partidos.map((p) => p.id)),
    cargarExtras(db, equipo.id, anio, datos),
    db.from('players').select('id, email, notify, status').eq('team_id', equipo.id).not('email', 'is', null),
    db.from('wrapped_enviados').select('player_id').eq('year', anio).in('player_id', datos.jugadores.map((j) => j.id)),
  ]);
  if (fichas.error) throw new Error(fichas.error.message);
  if (previos.error) throw new Error(previos.error.message);
  const ya = new Set((previos.data as { player_id: string }[]).map((e) => e.player_id));
  const elegibles = (fichas.data as { id: string; email: string; notify: boolean | null; status: string | null }[])
    .filter((f) => f.email.trim() && (solo ? f.id === solo : f.notify !== false && f.status !== 'Inactivo'));
  const destinos = solo ? elegibles : elegibles.filter((f) => !ya.has(f.id));

  const nombreEquipo = String(equipo.team_name || 'MiClubPro');
  const correos = destinos.flatMap((f) => {
    const jugador = datos.jugadores.find((j) => j.id === f.id);
    if (!jugador) return [];
    const w = armarWrapped(datos, jugador, anio, votos, extras);
    const c = w.cronica;
    const cifras = { jugados: w.resumen.jugados, votos: w.votos.total, goles: w.resumen.goles, mvps: w.resumen.mvps, racha: w.resumen.mejorRacha };
    const x = w.extras;
    const textos = {
      teamName: nombreEquipo, titular: c.titular, sello: c.sello.nombre, texto: c.sello.texto, gracias: c.gracias, mensaje: w.mensaje,
      socio: w.resumen.socio?.nombre ?? '', rival: c.rival?.nombre ?? '',
    };
    const armar = (e: (v: unknown) => string) => templateWrapped({
      ...cifras, anio, linea: c.linea, puntos: w.partidos.map((p) => p.jugo), foto: fotoSegura(jugador.photo_url),
      ...(Object.fromEntries(Object.entries(textos).map(([k, v]) => [k, e(v)])) as typeof textos),
      socioVeces: w.resumen.socio?.veces ?? 0, rivalVeces: c.rival?.veces ?? 0,
      semanas: x.semanas.map((s) => ({ fecha: diaDe(s.semana), votos: s.votos })), semanasLider: x.semanasLider,
      lesion: x.lesion && { titulo: e(x.lesion.titulo), texto: e(x.lesion.texto) },
      torneo: x.torneo && { titulo: e(x.torneo.titulo), texto: e(x.torneo.texto) },
      ficha: x.ficha.map((f) => ({ etiqueta: e(f.etiqueta), valor: e(f.valor) })),
      momentos: c.momentos.map((m) => ({ fecha: e(m.fecha), titulo: e(m.titulo), texto: e(m.texto) })), metas: w.metas.map(e),
    });
    const { html } = armar(escapar);
    // El asunto es texto plano: va sin escapar.
    const { subject } = armar(String);
    return [{
      id: f.id, resumen: { jugador: jugador.name, asunto: subject, sello: c.sello.nombre, ...cifras, semanas: x.semanas.length, torneo: x.torneo?.partidos ?? 0, lesion: x.lesion?.titulo ?? null, ficha: x.ficha.length, foto: Boolean(fotoSegura(jugador.photo_url)) },
      correo: { from: `${nombreEquipo.replace(/[<>"\r\n]/g, '').slice(0, 60)} <noreply@miclubpro.cl>`, to: f.email.trim(), subject: subject.replace(/[\r\n]+/g, ' '), html },
    }];
  });
  const base = { equipo: equipo.team_name, partidos, ya_enviados: solo ? 0 : elegibles.length - destinos.length };
  if (simular) return { ...base, destinatarios: correos.map((c) => c.resumen) };

  let enviados = 0;
  for (let i = 0; i < correos.length; i += 100) { // Resend acepta hasta 100 por lote
    let lote = correos.slice(i, i + 100);
    if (!solo) {
      // Se reservan antes de enviar: si dos envíos corren a la vez, cada jugador queda en uno solo.
      const { data, error } = await db.from('wrapped_enviados')
        .upsert(lote.map((c) => ({ player_id: c.id, year: anio })), { onConflict: 'player_id,year', ignoreDuplicates: true }).select('player_id');
      if (error) throw new Error(error.message);
      const reservados = new Set((data as { player_id: string }[]).map((r) => r.player_id));
      lote = lote.filter((c) => reservados.has(c.id));
    }
    if (lote.length === 0) continue;
    const res = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(lote.map((c) => c.correo)),
    }).catch((e) => new Response(String(e), { status: 502 }));
    if (!res.ok) {
      const error = (await res.text()).slice(0, 300);
      // No salió ninguno del lote: se suelta la reserva para poder reintentar.
      if (!solo) await db.from('wrapped_enviados').delete().eq('year', anio).in('player_id', lote.map((c) => c.id));
      return { ...base, enviados, error };
    }
    enviados += lote.length;
  }
  return { ...base, enviados };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  try {
    const db: Db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const cuerpo = await req.json().catch(() => ({}));
    const simular = cuerpo.simular === true;
    const anio = anioWrapped();

    const tokenCron = req.headers.get('x-cron-token');
    if (tokenCron) {
      const { data: valido } = await db.from('cron_tokens').select('nombre').eq('nombre', 'wrapped-anual').eq('token', tokenCron).maybeSingle();
      if (!valido) return json({ error: 'No autorizado' }, 401);
      const { data: equipos, error } = await db.from('team_settings').select('id, team_name, aviso_wrapped').order('id');
      if (error) throw new Error(error.message);
      const resultado: unknown[] = [];
      for (const e of equipos) {
        if (e.aviso_wrapped === false) { resultado.push({ equipo: e.team_name, omitido: 'Apagado en Ajustes' }); continue; }
        // Que falle un equipo no deja sin correo a los demás.
        resultado.push(await enviarEquipo(db, e, anio, simular).catch((x) => ({ equipo: e.team_name, error: String(x?.message ?? x) })));
      }
      return json({ ok: true, simular, anio, equipos: resultado });
    }

    const { data: { user } } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''));
    if (!user) return json({ error: 'Inicia sesión para enviar correos' }, 401);
    const { data: equipo } = await db.from('team_settings').select('id, team_name, owner_id').eq('id', Number(cuerpo.team_id) || 0).maybeSingle();
    const { data: ficha } = equipo
      ? await db.from('players').select('id, is_admin').eq('team_id', equipo.id).eq('user_id', user.id).maybeSingle()
      : { data: null };
    if (!equipo || (equipo.owner_id !== user.id && ficha?.is_admin !== true)) return json({ error: 'Solo el admin del equipo puede enviarlo' }, 403);
    if (cuerpo.prueba === true && !ficha) return json({ error: 'Tu cuenta no tiene ficha de jugador con correo' }, 400);

    return json({ ok: true, simular, anio, ...(await enviarEquipo(db, equipo, anio, simular, cuerpo.prueba === true ? ficha.id : undefined)) });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
