-- Cobro por partido ("pagar la cancha"), además de la cuota mensual.
--
-- · team_settings.modo_cobro:
--     'mensual' → como siempre: cuota mensual para todos.
--     'partido' → no hay cuota; cada uno paga los partidos que confirmó.
--     'mixto'   → los socios pagan cuota; quien tiene players.paga_cuota = false
--                 paga por partido.
-- · team_settings.precio_partido: lo que paga cada jugador por partido.
--   matches.precio_jugador lo cambia para un partido (0 = gratis).
--   matches.costo_cancha es lo que cuesta la cancha, para mostrar cuánto falta juntar.
-- · pagos_partido: una fila por jugador que confirmó, con lo que debe (monto) y
--   lo que ya pagó (pagado, admite abonos). El monto se congela cuando se juega
--   el partido. Solo partidos deportivos y de torneo; los recreacionales no.
-- · comprobantes.match_id: el comprobante es de un partido y no de la cuota.
-- · Recordatorios por correo después del partido: función cobro-partido (pg_cron).

alter table public.team_settings
  add column if not exists modo_cobro text not null default 'mensual',
  add column if not exists precio_partido numeric,
  add column if not exists aviso_cobro_partido boolean not null default true;

alter table public.team_settings drop constraint if exists team_settings_modo_cobro_check;
alter table public.team_settings add constraint team_settings_modo_cobro_check
  check (modo_cobro in ('mensual', 'partido', 'mixto'));
alter table public.team_settings drop constraint if exists team_settings_precio_partido_check;
alter table public.team_settings add constraint team_settings_precio_partido_check
  check (precio_partido is null or (precio_partido >= 0 and precio_partido <= 1000000));

alter table public.players add column if not exists paga_cuota boolean not null default true;

alter table public.matches
  add column if not exists precio_jugador numeric check (precio_jugador is null or (precio_jugador >= 0 and precio_jugador <= 1000000)),
  add column if not exists costo_cancha numeric check (costo_cancha is null or (costo_cancha >= 0 and costo_cancha <= 10000000));

create table if not exists public.pagos_partido (
  id uuid primary key default gen_random_uuid(),
  team_id integer not null references public.team_settings(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  monto numeric not null check (monto >= 0 and monto <= 1000000),
  pagado numeric not null default 0 check (pagado >= 0 and pagado <= 1000000),
  estado text not null default 'Pendiente' check (estado in ('Pendiente', 'Pagado', 'Exento')),
  medio text check (char_length(medio) <= 40),
  pagado_at timestamptz,
  avisos smallint not null default 0,
  ultimo_aviso_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, player_id)
);

create index if not exists pagos_partido_equipo on public.pagos_partido (team_id, estado);
create index if not exists pagos_partido_jugador on public.pagos_partido (player_id, estado);

-- El estado sale de los montos: completo → Pagado; Exento se respeta.
create or replace function public.pagos_partido_estado()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.estado <> 'Exento' then
    new.estado := case when new.pagado >= new.monto then 'Pagado' else 'Pendiente' end;
  end if;
  if new.pagado > 0 and new.pagado_at is null then new.pagado_at := now(); end if;
  if new.pagado = 0 then new.pagado_at := null; end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists pagos_partido_estado on public.pagos_partido;
create trigger pagos_partido_estado before insert or update on public.pagos_partido
  for each row execute function public.pagos_partido_estado();

alter table public.pagos_partido enable row level security;

drop policy if exists "pagos_partido: ver el mío o, si soy admin, los del equipo" on public.pagos_partido;
create policy "pagos_partido: ver el mío o, si soy admin, los del equipo"
  on public.pagos_partido for select
  using (public.es_mi_ficha(player_id) or public.es_admin_equipo(team_id));

drop policy if exists "pagos_partido: el admin registra" on public.pagos_partido;
create policy "pagos_partido: el admin registra"
  on public.pagos_partido for insert
  with check (public.es_admin_equipo(team_id) and team_id = public.equipo_del_jugador(player_id));

drop policy if exists "pagos_partido: el admin actualiza" on public.pagos_partido;
create policy "pagos_partido: el admin actualiza"
  on public.pagos_partido for update
  using (public.es_admin_equipo(team_id))
  with check (public.es_admin_equipo(team_id));

drop policy if exists "pagos_partido: el admin borra" on public.pagos_partido;
create policy "pagos_partido: el admin borra"
  on public.pagos_partido for delete
  using (public.es_admin_equipo(team_id));

-- Precio por jugador de un partido, o null si ese partido no se cobra.
create or replace function public.precio_del_partido(p_match uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select case
    when t.modo_cobro = 'mensual' or m.event_type = 'Recreacional' then null
    else coalesce(m.precio_jugador, t.precio_partido)
  end
  from public.matches m join public.team_settings t on t.id = m.team_id
  where m.id = p_match;
$$;

-- Deja la lista de cobro del partido al día con quienes confirmaron:
--   · suma a quien confirmó y aún no tiene fila;
--   · quita a quien ya no va y no ha pagado nada;
--   · antes del partido, ajusta el monto si cambió el precio (después queda congelado).
-- La puede llamar el admin del equipo o el servidor (cron).
create or replace function public.sincronizar_cobro_partido(p_match uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_team integer;
  v_fecha timestamptz;
  v_modo text;
  v_precio numeric;
  v_filas integer;
begin
  select m.team_id, m.date, t.modo_cobro into v_team, v_fecha, v_modo
  from public.matches m join public.team_settings t on t.id = m.team_id where m.id = p_match;
  if v_team is null then return 0; end if;
  if coalesce(auth.role(), '') <> 'service_role' and not public.es_admin_equipo(v_team) then
    raise exception 'Solo el capitán puede actualizar el cobro del partido';
  end if;

  v_precio := public.precio_del_partido(p_match);
  if v_precio is null or v_precio <= 0 then return 0; end if;

  insert into public.pagos_partido (team_id, match_id, player_id, monto)
  select v_team, p_match, a.player_id, v_precio
  from public.attendance a
  join public.players p on p.id = a.player_id and p.team_id = v_team
  where a.match_id = p_match and a.status = 'Voy'
    and (v_modo = 'partido' or (v_modo = 'mixto' and p.paga_cuota = false))
  on conflict (match_id, player_id) do nothing;

  delete from public.pagos_partido pp
  where pp.match_id = p_match and pp.pagado = 0 and pp.estado = 'Pendiente'
    and not exists (
      select 1 from public.attendance a join public.players p on p.id = a.player_id
      where a.match_id = p_match and a.player_id = pp.player_id and a.status = 'Voy'
        and (v_modo = 'partido' or (v_modo = 'mixto' and p.paga_cuota = false))
    );

  if v_fecha > now() then
    update public.pagos_partido set monto = v_precio
    where match_id = p_match and estado = 'Pendiente' and pagado = 0 and monto <> v_precio;
  end if;

  select count(*) into v_filas from public.pagos_partido where match_id = p_match;
  return v_filas;
end;
$$;

revoke all on function public.sincronizar_cobro_partido(uuid) from public, anon;
grant execute on function public.sincronizar_cobro_partido(uuid) to authenticated, service_role;
-- precio_del_partido solo se usa por dentro (sincronizar y el servidor).
revoke all on function public.precio_del_partido(uuid) from public, anon, authenticated;
grant execute on function public.precio_del_partido(uuid) to service_role;

-- Comprobantes de un partido.
alter table public.comprobantes add column if not exists match_id uuid references public.matches(id) on delete set null;

drop policy if exists "comprobantes: el jugador sube el suyo" on public.comprobantes;
create policy "comprobantes: el jugador sube el suyo"
  on public.comprobantes for insert
  with check (
    public.es_mi_ficha(player_id)
    and team_id = public.equipo_del_jugador(player_id)
    and status = 'por_revisar'
    and reviewed_at is null and reviewed_by is null and monto_aprobado is null
    and split_part(file_path, '/', 1) = team_id::text
    and split_part(file_path, '/', 2) = player_id::text
    and (match_id is null or exists (select 1 from public.matches m where m.id = match_id and m.team_id = comprobantes.team_id))
  );

-- Recordatorios de cobro después del partido (función cobro-partido).
-- Todos los días a las 13:00 UTC (10:00 en Chile; 9:00 en invierno).
insert into public.cron_tokens (nombre) values ('cobro-partido') on conflict do nothing;

select cron.unschedule('cobro-partido-diario') where exists (select 1 from cron.job where jobname = 'cobro-partido-diario');
select cron.schedule('cobro-partido-diario', '0 13 * * *', $cron$
  select net.http_post(
    url := 'https://wmcycxnydunfjnirmjuy.supabase.co/functions/v1/cobro-partido',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-token', (select token from public.cron_tokens where nombre = 'cobro-partido')
    ),
    body := '{}'::jsonb
  );
$cron$);
