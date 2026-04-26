ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;
ALTER TABLE public.absence_reasons ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;