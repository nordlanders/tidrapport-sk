-- A one-time password reset for one account ran here. The literal password was
-- removed from source; it is no longer valid and passwords are now set only
-- through the admin-set-password and change-password functions.

UPDATE public.profiles
SET must_change_password = true,
    updated_at = now()
WHERE id = 'f531aaeb-44ae-4691-8d82-94e3bf7094dc';