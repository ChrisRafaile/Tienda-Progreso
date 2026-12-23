-- PROPUESTA pendiente de aprobación. Solo Supabase.
-- Sin políticas en storage.objects: únicamente la API (service_role) puede escribir.
-- `repuestos-media` es de lectura pública; `sunat-comprobantes` se sirve con URL firmada.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('repuestos-media', 'repuestos-media', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('sunat-comprobantes', 'sunat-comprobantes', false, 1048576, array['application/xml', 'application/zip', 'application/pdf'])
on conflict (id) do nothing;
