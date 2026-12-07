-- Charla previa: hasta tres lecciones de Táctica que el capitán deja para un partido.
-- Son los id de src/lib/tactica.ts. La lee todo el equipo y la cambia el admin, con
-- las mismas reglas que ya tiene la tabla de partidos.
alter table public.matches add column if not exists charla text[]
  check (charla is null or cardinality(charla) <= 3);
comment on column public.matches.charla is 'Lecciones de Táctica para ver antes del partido (id, máximo 3).';
