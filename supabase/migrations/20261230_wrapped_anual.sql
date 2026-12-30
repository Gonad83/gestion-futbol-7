-- Wrapped de fin de año por correo (función wrapped-anual).
--   aviso_wrapped     → interruptor del capitán en Ajustes.
--   wrapped_enviados  → uno por jugador y año, para no mandarlo dos veces aunque
--                       el capitán lo adelante a mano o el cron se repita.
alter table public.team_settings add column if not exists aviso_wrapped boolean not null default true;

create table if not exists public.wrapped_enviados (
  player_id uuid not null references public.players(id) on delete cascade,
  year integer not null,
  sent_at timestamptz not null default now(),
  primary key (player_id, year)
);
alter table public.wrapped_enviados enable row level security;
revoke all on public.wrapped_enviados from anon, authenticated;

insert into public.cron_tokens (nombre) values ('wrapped-anual') on conflict do nothing;

-- Cada 28 de diciembre a las 15:00 UTC (12:00 en Chile).
select cron.unschedule('wrapped-anual') where exists (select 1 from cron.job where jobname = 'wrapped-anual');
select cron.schedule('wrapped-anual', '0 15 28 12 *', $cron$
  select net.http_post(
    url := 'https://wmcycxnydunfjnirmjuy.supabase.co/functions/v1/wrapped-anual',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-token', (select token from public.cron_tokens where nombre = 'wrapped-anual')
    ),
    body := '{}'::jsonb
  );
$cron$);
