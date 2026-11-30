-- Inter Generaciones: avisos al celular.
--
-- · Al publicarse la formación de un partido → a los inscritos.
-- · Recordatorio de convocatoria → a los inscritos que no han respondido ese partido.
--
-- Los piden capitán y subcapitanes desde la app. Los invitados no tienen cuenta,
-- así que no reciben. El nombre del partido viene de la app porque el programa
-- del torneo vive en el código; se recorta antes de mandarlo.

create table if not exists public.intergen_push_log (
  edition_id  uuid not null references public.intergen_editions(id) on delete cascade,
  match_code  text not null,
  tipo        text not null check (tipo in ('formacion', 'convocatoria')),
  sent_at     timestamptz not null default now(),
  primary key (edition_id, match_code, tipo)
);
alter table public.intergen_push_log enable row level security;
revoke all on public.intergen_push_log from anon, authenticated;

/**
 * Pide el aviso. Devuelve a cuántos jugadores va dirigido, o -1 si ya se avisó
 * hace poco (convocatoria: 1 hora; formación: 6 horas) para no llenar de avisos.
 */
create or replace function public.intergen_avisar(
  p_edition uuid, p_match_code text, p_tipo text, p_titulo text, p_cuando text
) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_equipo integer := public.equipo_de_edicion(p_edition);
  v_titulo text := left(btrim(regexp_replace(coalesce(p_titulo, ''), '[[:cntrl:]]', ' ', 'g')), 60);
  v_cuando text := left(btrim(regexp_replace(coalesce(p_cuando, ''), '[[:cntrl:]]', ' ', 'g')), 60);
  v_ultimo timestamptz;
  v_ids uuid[];
begin
  if v_equipo is null or not public.es_armador(v_equipo) then
    raise exception 'Solo capitán y subcapitanes pueden avisar';
  end if;
  if p_tipo not in ('formacion', 'convocatoria') or p_match_code !~ '^[A-Z0-9]{1,6}$' or v_titulo = '' then
    raise exception 'Aviso no válido';
  end if;

  select sent_at into v_ultimo from public.intergen_push_log
  where edition_id = p_edition and match_code = p_match_code and tipo = p_tipo for update;
  if v_ultimo > now() - (case p_tipo when 'formacion' then interval '6 hours' else interval '1 hour' end) then
    return -1;
  end if;

  -- Inscritos con ficha, menos quien avisa; en la convocatoria, solo los que no han respondido.
  select array_agg(p.player_id) into v_ids
  from public.intergen_participants p
  join public.players j on j.id = p.player_id
  where p.edition_id = p_edition
    and j.user_id is distinct from auth.uid()
    and (p_tipo = 'formacion' or not exists (
      select 1 from public.intergen_callups c
      where c.edition_id = p_edition and c.match_code = p_match_code and c.player_id = p.player_id));
  if v_ids is null then return 0; end if;

  insert into public.intergen_push_log (edition_id, match_code, tipo) values (p_edition, p_match_code, p_tipo)
  on conflict (edition_id, match_code, tipo) do update set sent_at = now();

  perform public.pedir_push(jsonb_build_object(
    'tipo', 'intergen', 'edition_id', p_edition, 'player_ids', to_jsonb(v_ids),
    'tag', 'intergen-' || p_tipo || '-' || p_match_code,
    'title', case p_tipo when 'formacion' then '📋 Formación publicada' else '⚽ ¿Vas al partido?' end,
    'body', v_titulo || case when v_cuando <> '' then ' · ' || v_cuando else '' end
      || case p_tipo when 'formacion' then '. Mira si eres titular.' else '. Todavía no respondes la convocatoria.' end
  ));
  return array_length(v_ids, 1);
end;
$$;
revoke all on function public.intergen_avisar(uuid, text, text, text, text) from public, anon;
grant execute on function public.intergen_avisar(uuid, text, text, text, text) to authenticated;
