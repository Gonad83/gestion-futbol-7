-- Inter Generaciones: quién hizo los goles de cada partido nuestro.
--
-- Una fila por jugador y partido, con cuántos goles hizo. Va atada a la
-- inscripción (intergen_participants), así sirve igual para los de la plantilla
-- y para los invitados. Los anotan capitán y subcapitanes; los ve todo el equipo.

/** Edición en la que está una inscripción, sea de la plantilla o invitado. */
create or replace function public.edicion_del_inscrito(p_participant uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select edition_id from public.intergen_participants where id = p_participant;
$$;
revoke all on function public.edicion_del_inscrito(uuid) from public, anon;
grant execute on function public.edicion_del_inscrito(uuid) to authenticated;

create table if not exists public.intergen_goals (
  edition_id      uuid not null references public.intergen_editions(id) on delete cascade,
  match_code      text not null,
  participant_id  uuid not null references public.intergen_participants(id) on delete cascade,
  goals           smallint not null check (goals between 1 and 30),
  updated_at      timestamptz not null default now(),
  primary key (edition_id, match_code, participant_id)
);

alter table public.intergen_goals enable row level security;

drop policy if exists "intergen goles: ver" on public.intergen_goals;
drop policy if exists "intergen goles: armador" on public.intergen_goals;
create policy "intergen goles: ver" on public.intergen_goals for select to authenticated
  using (public.es_miembro(public.equipo_de_edicion(edition_id)) or public.es_superadmin());
create policy "intergen goles: armador" on public.intergen_goals for all to authenticated
  using (public.es_armador(public.equipo_de_edicion(edition_id)))
  with check (
    public.es_armador(public.equipo_de_edicion(edition_id))
    and public.edicion_del_inscrito(participant_id) = edition_id
  );

-- Igual que el resto de las tablas: sin sesión no se escribe.
revoke insert, update, delete, truncate, references, trigger on public.intergen_goals from anon;
revoke truncate, references, trigger on public.intergen_goals from authenticated;
