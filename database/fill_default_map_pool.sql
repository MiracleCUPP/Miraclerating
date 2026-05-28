-- Заполнить стандартный CS2 map pool для турниров, где он пустой.
-- Используй в Supabase SQL Editor.

update tournaments
set map_pool = '["Dust2","Mirage","Nuke","Ancient","Inferno","Overpass","Anubis"]'::jsonb
where map_pool is null
   or map_pool = '[]'::jsonb;
