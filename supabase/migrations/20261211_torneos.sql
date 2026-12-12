-- Torneos cortos (4 a 16 equipos): primera versión, sin cobro.
--
-- El torneo cuelga de la cuenta de quien lo organiza (owner_id), no de un
-- equipo: un organizador puede no tener equipo.
--
-- Permisos:
--   quien organiza   → todo, pero solo en sus torneos;
--   crear torneos    → por ahora solo el dueño de la plataforma (es_superadmin);
--   sin cuenta       → no toca las tablas: mira con torneo_publico() e inscribe
--                      con inscribir_equipo(). Los teléfonos nunca salen ahí.
--
-- No confundir con 20260507_tournaments.sql, que nunca se aplicó.

create table if not exists public.torneos (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug                text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  nombre              text not null check (char_length(btrim(nombre)) between 3 and 80),
  lugar               text check (char_length(lugar) <= 120),
  -- [{ "fecha": "2027-01-16", "desde": "09:00", "hasta": "20:00" }]
  dias                jsonb not null default '[]'::jsonb check (jsonb_typeof(dias) = 'array' and jsonb_array_length(dias) <= 10),
  canchas             integer not null default 2 check (canchas between 1 and 6),
  -- Bloque completo: tiempo de juego más el cambio de equipos.
  minutos             integer not null default 45 check (minutos between 15 and 120),
  cupo                integer not null default 12 check (cupo between 4 and 16),
  copa_plata          boolean not null default true,
  tercer_lugar        boolean not null default false,
  -- Valor de la inscripción y cómo pagarla: se paga directo a quien organiza.
  info_inscripcion    text check (char_length(info_inscripcion) <= 600),
  inscripcion_abierta boolean not null default false,
  -- El fixture y los resultados se ven en la página pública solo si está publicado.
  publicado           boolean not null default false,
  created_at          timestamptz not null default now()
);

create table if not exists public.torneo_equipos (
  id         uuid primary key default gen_random_uuid(),
  torneo_id  uuid not null references public.torneos(id) on delete cascade,
  nombre     text not null check (char_length(btrim(nombre)) between 2 and 40),
  contacto   text check (char_length(contacto) <= 80),
  telefono   text check (char_length(telefono) <= 20),
  aceptado   boolean not null default false,
  pagado     boolean not null default false,
  grupo      text check (grupo in ('A', 'B', 'C', 'D')),
  orden      integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists torneo_equipos_nombre_unico on public.torneo_equipos (torneo_id, lower(btrim(nombre)));

create table if not exists public.torneo_partidos (
  id            uuid primary key default gen_random_uuid(),
  torneo_id     uuid not null references public.torneos(id) on delete cascade,
  codigo        text not null check (char_length(codigo) <= 8),
  fase          text not null check (fase in ('grupo', 'oro', 'plata', 'tercero')),
  ronda         integer not null,
  grupo         text,
  -- Diferido: no deja borrar un equipo con partidos, pero sí el torneo entero.
  local_id      uuid references public.torneo_equipos(id) deferrable initially deferred,
  visita_id     uuid references public.torneo_equipos(id) deferrable initially deferred,
  origen_local  text,
  origen_visita text,
  fecha         date,
  hora          text check (hora ~ '^\d{2}:\d{2}$'),
  cancha        integer check (cancha between 1 and 6),
  goles_local   integer check (goles_local between 0 and 99),
  goles_visita  integer check (goles_visita between 0 and 99),
  penales       text check (penales in ('local', 'visita')),
  unique (torneo_id, codigo),
  check ((goles_local is null) = (goles_visita is null))
);
create index if not exists torneos_owner on public.torneos (owner_id);
create index if not exists torneo_partidos_local on public.torneo_partidos (local_id);
create index if not exists torneo_partidos_visita on public.torneo_partidos (visita_id);

alter table public.torneos enable row level security;
alter table public.torneo_equipos enable row level security;
alter table public.torneo_partidos enable row level security;

create or replace function public.es_organizador(p_torneo uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.torneos t where t.id = p_torneo and t.owner_id = auth.uid());
$$;
revoke all on function public.es_organizador(uuid) from public, anon;
grant execute on function public.es_organizador(uuid) to authenticated;

drop policy if exists "torneos: ver los míos" on public.torneos;
drop policy if exists "torneos: crear" on public.torneos;
drop policy if exists "torneos: editar los míos" on public.torneos;
drop policy if exists "torneos: borrar los míos" on public.torneos;
create policy "torneos: ver los míos" on public.torneos for select to authenticated using (owner_id = (select auth.uid()));
create policy "torneos: crear" on public.torneos for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.es_superadmin()));
create policy "torneos: editar los míos" on public.torneos for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "torneos: borrar los míos" on public.torneos for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "torneo equipos: quien organiza" on public.torneo_equipos;
create policy "torneo equipos: quien organiza" on public.torneo_equipos for all to authenticated
  using (public.es_organizador(torneo_id)) with check (public.es_organizador(torneo_id));

drop policy if exists "torneo partidos: quien organiza" on public.torneo_partidos;
create policy "torneo partidos: quien organiza" on public.torneo_partidos for all to authenticated
  using (public.es_organizador(torneo_id)) with check (public.es_organizador(torneo_id));

revoke all on public.torneos, public.torneo_equipos, public.torneo_partidos from anon;
revoke truncate, references, trigger on public.torneos, public.torneo_equipos, public.torneo_partidos from authenticated;

-- ── Guardar el fixture completo de una vez ──────────────────────────────────
-- Corre con los permisos de quien llama: las políticas de arriba deciden.
-- Con las dos listas vacías borra el fixture y deja a los equipos sin grupo.
create or replace function public.guardar_fixture(p_torneo uuid, p_equipos jsonb, p_partidos jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.es_organizador(p_torneo) then
    raise exception 'Este torneo no es tuyo';
  end if;
  if jsonb_array_length(p_partidos) > 100 then
    raise exception 'Demasiados partidos';
  end if;

  delete from public.torneo_partidos where torneo_id = p_torneo;
  update public.torneo_equipos set grupo = null, orden = 0 where torneo_id = p_torneo;
  update public.torneo_equipos e set grupo = x.grupo, orden = x.orden
    from jsonb_to_recordset(p_equipos) as x(id uuid, grupo text, orden integer)
    where e.id = x.id and e.torneo_id = p_torneo;

  insert into public.torneo_partidos
    (torneo_id, codigo, fase, ronda, grupo, local_id, visita_id, origen_local, origen_visita, fecha, hora, cancha)
  select p_torneo, x.codigo, x.fase, x.ronda, x.grupo, x.local_id, x.visita_id, x.origen_local, x.origen_visita, x.fecha, x.hora, x.cancha
    from jsonb_to_recordset(p_partidos) as x(
      codigo text, fase text, ronda integer, grupo text, local_id uuid, visita_id uuid,
      origen_local text, origen_visita text, fecha date, hora text, cancha integer);

  -- Los equipos de los partidos tienen que ser de este torneo.
  if exists (
    select 1 from public.torneo_partidos p
    join public.torneo_equipos e on e.id in (p.local_id, p.visita_id)
    where p.torneo_id = p_torneo and e.torneo_id <> p_torneo
  ) then
    raise exception 'Hay un equipo que no es de este torneo';
  end if;

  if jsonb_array_length(p_partidos) = 0 then
    update public.torneos set publicado = false where id = p_torneo;
  else
    update public.torneos set inscripcion_abierta = false where id = p_torneo;
  end if;
end;
$$;
revoke all on function public.guardar_fixture(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.guardar_fixture(uuid, jsonb, jsonb) to authenticated;

-- ── Página pública ──────────────────────────────────────────────────────────
-- Devuelve null si el torneo no existe o todavía no se muestra.
create or replace function public.torneo_publico(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'nombre', t.nombre, 'lugar', t.lugar, 'dias', t.dias, 'canchas', t.canchas, 'minutos', t.minutos,
    'cupo', t.cupo, 'publicado', t.publicado, 'inscripcion_abierta', t.inscripcion_abierta,
    'info_inscripcion', case when t.inscripcion_abierta then t.info_inscripcion end,
    'cupos_libres', greatest(0, t.cupo - (select count(*) from public.torneo_equipos e where e.torneo_id = t.id)),
    'equipos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'nombre', e.nombre,
        'grupo', case when t.publicado then e.grupo end, 'orden', case when t.publicado then e.orden else 0 end
      ) order by e.created_at)
      from public.torneo_equipos e where e.torneo_id = t.id and e.aceptado), '[]'::jsonb),
    'partidos', case when t.publicado then coalesce((
      select jsonb_agg(jsonb_build_object(
        'codigo', p.codigo, 'fase', p.fase, 'ronda', p.ronda, 'grupo', p.grupo,
        'local_id', p.local_id, 'visita_id', p.visita_id,
        'origen_local', p.origen_local, 'origen_visita', p.origen_visita,
        'fecha', p.fecha, 'hora', p.hora, 'cancha', p.cancha,
        'goles_local', p.goles_local, 'goles_visita', p.goles_visita, 'penales', p.penales
      ) order by p.fecha, p.hora, p.cancha)
      from public.torneo_partidos p where p.torneo_id = t.id), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.torneos t
  where t.slug = p_slug and (t.publicado or t.inscripcion_abierta);
$$;
revoke all on function public.torneo_publico(text) from public;
grant execute on function public.torneo_publico(text) to anon, authenticated;

-- Inscripción desde el enlace. Queda por aceptar: no aparece en la página hasta
-- que quien organiza la revise, pero ya ocupa su cupo.
create or replace function public.inscribir_equipo(p_slug text, p_nombre text, p_contacto text, p_telefono text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_torneo public.torneos;
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
  v_contacto text := btrim(regexp_replace(coalesce(p_contacto, ''), '\s+', ' ', 'g'));
  v_telefono text := regexp_replace(coalesce(p_telefono, ''), '[^0-9+]', '', 'g');
begin
  -- El candado evita que dos inscripciones a la vez ocupen el último cupo.
  select * into v_torneo from public.torneos where slug = p_slug for update;
  if not found or not v_torneo.inscripcion_abierta then
    return jsonb_build_object('error', 'Las inscripciones de este torneo están cerradas.');
  end if;
  if char_length(v_nombre) not between 2 and 40 then
    return jsonb_build_object('error', 'Escribe el nombre del equipo (entre 2 y 40 letras).');
  end if;
  if char_length(v_contacto) not between 2 and 80 then
    return jsonb_build_object('error', 'Escribe tu nombre.');
  end if;
  if char_length(v_telefono) not between 8 and 16 then
    return jsonb_build_object('error', 'Revisa el teléfono: deben ser al menos 8 números.');
  end if;
  if exists (select 1 from public.torneo_equipos where torneo_id = v_torneo.id and lower(btrim(nombre)) = lower(v_nombre)) then
    return jsonb_build_object('error', 'Ya hay un equipo inscrito con ese nombre.');
  end if;
  if (select count(*) from public.torneo_equipos where torneo_id = v_torneo.id) >= v_torneo.cupo then
    return jsonb_build_object('error', 'Ya no quedan cupos.');
  end if;
  insert into public.torneo_equipos (torneo_id, nombre, contacto, telefono)
    values (v_torneo.id, v_nombre, v_contacto, v_telefono);
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.inscribir_equipo(text, text, text, text) from public;
grant execute on function public.inscribir_equipo(text, text, text, text) to anon, authenticated;
