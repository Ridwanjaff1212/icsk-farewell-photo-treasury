CREATE TABLE public.favorite_sets (code text PRIMARY KEY CHECK (code ~ '^[A-Z0-9]{6}$'), photo_ids uuid[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.favorite_sets TO service_role;
ALTER TABLE public.favorite_sets ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.get_favorites(_code text) RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT coalesce((SELECT photo_ids FROM favorite_sets WHERE code = upper(_code)), '{}'::uuid[]) $$;
CREATE OR REPLACE FUNCTION public.save_favorites(_code text, _ids uuid[]) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ INSERT INTO favorite_sets(code, photo_ids, updated_at) VALUES (upper(_code), _ids[1:500], now()) ON CONFLICT (code) DO UPDATE SET photo_ids = excluded.photo_ids, updated_at = now() $$;
REVOKE EXECUTE ON FUNCTION public.get_favorites(text), public.save_favorites(text, uuid[]) FROM public;
GRANT EXECUTE ON FUNCTION public.get_favorites(text), public.save_favorites(text, uuid[]) TO anon, authenticated, service_role;