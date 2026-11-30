-- Inter Generaciones: jugadores que no están en la plantilla y formación por partido.
--
--  1. Invitados: un inscrito puede ser alguien de fuera de la plantilla. No tiene
--     ficha en players: se guarda su nombre y su puesto en la misma inscripción.
--  2. Su convocatoria la marca el capitán o un subcapitán (no tiene cuenta).
--  3. Formación: los titulares de cada partido nuestro, en orden de cancha
--     (arquero, defensas, medios, delanteros). La arman capitán y subcapitanes.

-- ── 1. Invitados ───────────────────────────────────────────────────────────
alter table public.intergen_participants alter column player_id drop not null;
alter table public.intergen_participants
  add column if not exists guest_name text check (guest_name is null or char_length(trim(guest_name)) between 2 and 60),
  add column if not exists guest_position text check (guest_position is null or char_length(guest_position) <= 40);

-- O es de la plantilla o es invitado, nunca las dos cosas.
alter table public.intergen_participants drop constraint if exists intergen_participants_quien_check;
alter table public.intergen_participants add constraint intergen_participants_quien_check
  check ((player_id is null) <> (guest_name is null));

alter policy "intergen participantes: admin" on public.intergen_participants
  using (public.es_admin_equipo(public.equipo_de_edicion(edition_id)))
  with check (
    public.es_admin_equipo(public.equipo_de_edicion(edition_id))
    and (player_id is null or public.equipo_del_jugador(player_id) = public.equipo_de_edicion(edition_id))
  );

-- ── 2. Convocatoria de los invitados ───────────────────────────────────────
/** Edición en la que está inscrito un invitado (nulo si no es invitado). */
create or replace function public.edicion_del_invitado(p_participant uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select edition_id from public.intergen_participants where id = p_participant and player_id is null;
$$;
revoke all on function public.edicion_del_invitado(uuid) from public, anon;
grant execute on function public.edicion_del_invitado(uuid) to authenticated;

alter table public.intergen_callups alter column player_id drop not null;
alter table public.intergen_callups
  add column if not exists participant_id uuid references public.intergen_participants(id) on delete cascade;

alter table public.intergen_callups drop constraint if exists intergen_callups_quien_check;
alter table public.intergen_callups add constraint intergen_callups_quien_check
  check ((player_id is null) <> (participant_id is null));
alter table public.intergen_callups drop constraint if exists intergen_callups_invitado_key;
alter table public.intergen_callups add constraint intergen_callups_invitado_key
  unique (edition_id, match_code, participant_id);

alter policy "intergen convocatoria: armador o el propio jugador" on public.intergen_callups
  using (
    public.es_armador(public.equipo_de_edicion(edition_id)) or public.es_mi_ficha(player_id)
  )
  with check (
    (
      player_id is not null
      and public.equipo_del_jugador(player_id) = public.equipo_de_edicion(edition_id)
      and (public.es_armador(public.equipo_de_edicion(edition_id)) or public.es_mi_ficha(player_id))
    )
    or (
      participant_id is not null
      and public.edicion_del_invitado(participant_id) = edition_id
      and public.es_armador(public.equipo_de_edicion(edition_id))
    )
  );

-- ── 3. Formación por partido ───────────────────────────────────────────────
create table if not exists public.intergen_lineups (
  edition_id  uuid not null references public.intergen_editions(id) on delete cascade,
  match_code  text not null,
  formation   text not null check (formation ~ '^[0-9](-[0-9]){1,3}$'),
  -- Inscripciones (intergen_participants.id) en orden de cancha; null = puesto vacío.
  starters    jsonb not null default '[]'::jsonb check (jsonb_typeof(starters) = 'array'),
  updated_at  timestamptz not null default now(),
  primary key (edition_id, match_code)
);

alter table public.intergen_lineups enable row level security;

drop policy if exists "intergen formación: ver" on public.intergen_lineups;
drop policy if exists "intergen formación: armador" on public.intergen_lineups;
create policy "intergen formación: ver" on public.intergen_lineups for select to authenticated
  using (public.es_miembro(public.equipo_de_edicion(edition_id)) or public.es_superadmin());
create policy "intergen formación: armador" on public.intergen_lineups for all to authenticated
  using (public.es_armador(public.equipo_de_edicion(edition_id)))
  with check (public.es_armador(public.equipo_de_edicion(edition_id)));

-- Igual que el resto de las tablas: sin sesión no se escribe.
revoke insert, update, delete, truncate, references, trigger on public.intergen_lineups from anon;
revoke truncate, references, trigger on public.intergen_lineups from authenticated;
