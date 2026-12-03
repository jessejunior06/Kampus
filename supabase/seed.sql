-- Spec §5 seed: three campuses. Edit freely.
insert into campuses (name, city) values
  ('University of Ghana', 'Accra'),
  ('KNUST', 'Kumasi'),
  ('UCC', 'Cape Coast')
on conflict (name) do nothing;
