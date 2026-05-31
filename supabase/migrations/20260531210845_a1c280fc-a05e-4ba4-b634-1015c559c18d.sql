UPDATE auth.users
SET encrypted_password = crypt('i@h3xnc5yZGe6kV#', gen_salt('bf')),
    updated_at = now()
WHERE id = 'f531aaeb-44ae-4691-8d82-94e3bf7094dc';

UPDATE public.profiles
SET must_change_password = true,
    updated_at = now()
WHERE id = 'f531aaeb-44ae-4691-8d82-94e3bf7094dc';