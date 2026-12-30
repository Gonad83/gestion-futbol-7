-- Videos del Wrapped: el celular crea el MP4 y queda guardado para el perfil.
-- Ruta: {equipo}/{jugador}/{año}.mp4. Privado: lo ven el propio jugador y los admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wrapped', 'wrapped', false, 31457280, array['video/mp4'])
on conflict (id) do nothing;

drop policy if exists "wrapped videos: ver" on storage.objects;
create policy "wrapped videos: ver" on storage.objects for select to authenticated
  using (bucket_id = 'wrapped' and (es_mi_ficha(jugador_de_ruta(name)) or es_admin_equipo(equipo_del_jugador(jugador_de_ruta(name)))));
drop policy if exists "wrapped videos: guardar" on storage.objects;
create policy "wrapped videos: guardar" on storage.objects for insert to authenticated
  with check (bucket_id = 'wrapped' and equipo_de_ruta(name) = equipo_del_jugador(jugador_de_ruta(name))
    and (es_mi_ficha(jugador_de_ruta(name)) or es_admin_equipo(equipo_del_jugador(jugador_de_ruta(name)))));
drop policy if exists "wrapped videos: reemplazar" on storage.objects;
create policy "wrapped videos: reemplazar" on storage.objects for update to authenticated
  using (bucket_id = 'wrapped' and (es_mi_ficha(jugador_de_ruta(name)) or es_admin_equipo(equipo_del_jugador(jugador_de_ruta(name)))))
  with check (bucket_id = 'wrapped' and equipo_de_ruta(name) = equipo_del_jugador(jugador_de_ruta(name))
    and (es_mi_ficha(jugador_de_ruta(name)) or es_admin_equipo(equipo_del_jugador(jugador_de_ruta(name)))));
drop policy if exists "wrapped videos: borrar" on storage.objects;
create policy "wrapped videos: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'wrapped' and (es_mi_ficha(jugador_de_ruta(name)) or es_admin_equipo(equipo_del_jugador(jugador_de_ruta(name)))));
