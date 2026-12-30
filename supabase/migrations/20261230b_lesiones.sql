-- Historial de lesiones. Hasta ahora la app solo sabía si alguien estaba lesionado
-- hoy, no desde cuándo ni cuándo volvió.
--   · Al marcar "Lesionado" en la ficha se abre una lesión; al volver a "Activo" se cierra.
--   · El capitán puede anotar a mano las anteriores.
-- Es un dato de salud: lo ven solo el propio jugador y los admin del equipo.
create table if not exists public.lesiones (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  desde date not null,
  hasta date,
  created_at timestamptz not null default now(),
  check (hasta is null or hasta >= desde)
);
create index if not exists lesiones_player_idx on public.lesiones (player_id, desde);
-- Como máximo una lesión abierta por jugador.
create unique index if not exists lesiones_abierta_idx on public.lesiones (player_id) where hasta is null;

alter table public.lesiones enable row level security;
revoke all on public.lesiones from anon;
grant select, insert, update, delete on public.lesiones to authenticated;
drop policy if exists "lesiones: verlas" on public.lesiones;
create policy "lesiones: verlas" on public.lesiones for select to authenticated
  using (es_mi_ficha(player_id) or es_admin_equipo(equipo_del_jugador(player_id)));
drop policy if exists "lesiones: el admin administra" on public.lesiones;
create policy "lesiones: el admin administra" on public.lesiones for all to authenticated
  using (es_admin_equipo(equipo_del_jugador(player_id)))
  with check (es_admin_equipo(equipo_del_jugador(player_id)));

create or replace function public.registrar_lesion() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare hoy date := (now() at time zone 'America/Santiago')::date;
begin
  if new.status = 'Lesionado' then
    insert into lesiones (player_id, desde) values (new.id, hoy)
    on conflict (player_id) where hasta is null do nothing;
  elsif new.status = 'Activo' then
    -- Marcado por error y corregido el mismo día: no fue una lesión.
    delete from lesiones where player_id = new.id and hasta is null and desde >= hoy;
    update lesiones set hasta = hoy where player_id = new.id and hasta is null;
  end if;
  return null;
end $$;
revoke all on function public.registrar_lesion() from public, anon, authenticated;

drop trigger if exists registrar_lesion on public.players;
create trigger registrar_lesion after update of status on public.players
  for each row when (old.status is distinct from new.status) execute function public.registrar_lesion();
drop trigger if exists registrar_lesion_alta on public.players;
create trigger registrar_lesion_alta after insert on public.players
  for each row when (new.status = 'Lesionado') execute function public.registrar_lesion();
