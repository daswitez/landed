-- Reference data for local development and the first deploy.
insert into public.cities (id, name, country_code, timezone, center_lng, center_lat, max_deposit_months, is_active, required_documents) values
  ('lisboa', 'Lisboa', 'PT', 'Europe/Lisbon', -9.145, 38.731, 2, true,
   '{"employed":["passport","contract","payslips_3"],"freelance":["passport","tax_return","bank_statements_3"],"student":["passport","enrolment","guarantor"]}'),
  ('porto', 'Porto', 'PT', 'Europe/Lisbon', -8.615, 41.152, 2, true,
   '{"employed":["passport","contract","payslips_3"],"freelance":["passport","tax_return","bank_statements_3"],"student":["passport","enrolment","guarantor"]}'),
  ('madrid', 'Madrid', 'ES', 'Europe/Madrid', -3.703, 40.417, 2, false, '{}'),
  ('berlin', 'Berlin', 'DE', 'Europe/Berlin', 13.405, 52.52, 3, false, '{}')
on conflict (id) do nothing;

insert into public.neighborhoods (id, city_id, name, center_lng, center_lat, typical_t1, image_url, vibe) values
  ('arroios', 'lisboa', 'Arroios', -9.135, 38.7334, 1150, '/placeholder/hood-1.jpg', '{"en":"Diverse and lively, with a market and corner cafés","pt":"Diverso e animado, com mercado e cafés de bairro","es":"Diverso y animado, con mercado y cafés de barrio"}'),
  ('campo-de-ourique', 'lisboa', 'Campo de Ourique', -9.166, 38.7186, 1300, '/placeholder/hood-2.jpg', '{"en":"Quiet, flat streets and small local shops","pt":"Tranquilo, ruas planas e comércio local","es":"Tranquilo, calles planas y comercio local"}'),
  ('alvalade', 'lisboa', 'Alvalade', -9.144, 38.753, 1100, '/placeholder/hood-3.jpg', '{"en":"Wide avenues, parks and good schools","pt":"Avenidas largas, jardins e boas escolas","es":"Avenidas anchas, parques y buenos colegios"}'),
  ('graca', 'lisboa', 'Graça', -9.131, 38.7173, 1200, '/placeholder/hood-4.jpg', '{"en":"Hilltop views and steep, charming lanes","pt":"Miradouros e ruas inclinadas com encanto","es":"Miradores y calles empinadas con encanto"}'),
  ('estrela', 'lisboa', 'Estrela', -9.16, 38.7127, 1350, '/placeholder/hood-2.jpg', '{"en":"Garden, basilica and calm residential blocks","pt":"Jardim, basílica e quarteirões calmos","es":"Jardín, basílica y manzanas tranquilas"}'),
  ('parque-das-nacoes', 'lisboa', 'Parque das Nações', -9.094, 38.768, 1400, '/placeholder/hood-3.jpg', '{"en":"Modern riverside, offices and long walks","pt":"Ribeirinho moderno, escritórios e passeios","es":"Ribera moderna, oficinas y paseos"}'),
  ('bonfim', 'porto', 'Bonfim', -8.596, 41.149, 850, '/placeholder/hood-porto-1.jpg', '{"en":"Creative, residential and close to the centre","pt":"Criativo, residencial e perto do centro","es":"Creativo, residencial y cerca del centro"}'),
  ('cedofeita', 'porto', 'Cedofeita', -8.62, 41.153, 900, '/placeholder/hood-porto-2.jpg', '{"en":"Galleries, cafés and tiled façades","pt":"Galerias, cafés e fachadas de azulejo","es":"Galerías, cafés y fachadas de azulejo"}')
on conflict (id) do nothing;

insert into public.categories (id, slug, sort_order, name) values
  ('remote', 'remote-work', 1, '{"en":"For remote work","pt":"Para trabalho remoto","es":"Para teletrabajo"}'),
  ('studios', 'studios', 2, '{"en":"Studios","pt":"Estúdios","es":"Estudios"}'),
  ('students', 'students', 3, '{"en":"Students","pt":"Estudantes","es":"Estudiantes"}'),
  ('families', 'families', 4, '{"en":"Families","pt":"Famílias","es":"Familias"}'),
  ('pets', 'pet-friendly', 5, '{"en":"Pet friendly","pt":"Aceita animais","es":"Aceptan mascotas"}')
on conflict (id) do nothing;

-- To make yourself admin after signing up once:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
