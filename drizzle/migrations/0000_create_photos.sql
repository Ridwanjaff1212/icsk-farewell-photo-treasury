CREATE TABLE public.photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_name text NOT NULL CHECK (char_length(guest_name) BETWEEN 1 AND 60),
  guest_role text CHECK (char_length(guest_role) <= 60),
  caption text CHECK (char_length(caption) <= 200),
  image_path text NOT NULL,
  hearts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.photos TO anon, authenticated;
GRANT ALL ON public.photos TO service_role;
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view photos" ON public.photos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can add photos" ON public.photos FOR INSERT TO anon, authenticated WITH CHECK (hearts = 0);
CREATE OR REPLACE FUNCTION public.heart_photo(_id uuid) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.photos SET hearts = hearts + 1 WHERE id = _id RETURNING hearts;
$$;
GRANT EXECUTE ON FUNCTION public.heart_photo(uuid) TO anon, authenticated;