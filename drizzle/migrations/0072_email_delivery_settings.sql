CREATE TABLE public.email_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton),
  name text NOT NULL DEFAULT 'Utgående e-post',
  provider text NOT NULL DEFAULT 'lovable' CHECK (provider IN ('lovable', 'smtp')),
  sender_name text CHECK (char_length(sender_name) <= 100 AND sender_name !~ '[[:cntrl:]]'),
  sender_address text CHECK (char_length(sender_address) <= 254 AND sender_address ~ '^[^[:space:]@<>",;]+@[^[:space:]@<>",;]+$'),
  smtp_host text CHECK (char_length(smtp_host) <= 253 AND smtp_host ~ '^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$'),
  smtp_port integer CHECK (smtp_port BETWEEN 1 AND 65535),
  smtp_security text CHECK (smtp_security IN ('tls', 'starttls', 'none')),
  smtp_username text CHECK (char_length(smtp_username) <= 254 AND smtp_username !~ '[[:cntrl:]]'),
  password_changed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_settings_smtp_complete CHECK (
    provider <> 'smtp' OR num_nulls(sender_address, smtp_host, smtp_port, smtp_security) = 0),
  CONSTRAINT email_settings_login_encrypted CHECK (smtp_username IS NULL OR smtp_security <> 'none'),
  CONSTRAINT email_settings_login_has_password CHECK ((smtp_username IS NULL) = (password_changed_at IS NULL))
);
COMMENT ON COLUMN public.email_settings.password_changed_at IS 'Set while a password is stored in email_settings_credentials; the password itself is never in this table.';
REVOKE ALL ON public.email_settings FROM anon, authenticated;
-- Writes go through save_email_settings only.
GRANT SELECT ON public.email_settings TO authenticated;
GRANT ALL ON public.email_settings TO service_role;
ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view email settings" ON public.email_settings FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Ciphertext only, readable by server functions only: no client grants and no policies on purpose.
CREATE TABLE public.email_settings_credentials (
  email_settings_id uuid PRIMARY KEY REFERENCES public.email_settings(id) ON DELETE CASCADE,
  password_ciphertext text NOT NULL
);
REVOKE ALL ON public.email_settings_credentials FROM anon, authenticated;
GRANT ALL ON public.email_settings_credentials TO service_role;
ALTER TABLE public.email_settings_credentials ENABLE ROW LEVEL SECURITY;

INSERT INTO public.email_settings DEFAULT VALUES;
CREATE TRIGGER email_settings_updated BEFORE UPDATE ON public.email_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER audit_email_settings AFTER UPDATE ON public.email_settings
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('email_settings');

-- Called by the email-settings server function after it has verified an administrator.
CREATE FUNCTION public.save_email_settings(
  _provider text, _sender_name text DEFAULT NULL, _sender_address text DEFAULT NULL, _host text DEFAULT NULL,
  _port integer DEFAULT NULL, _security text DEFAULT NULL, _username text DEFAULT NULL, _password_ciphertext text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  cur public.email_settings;
  new_host text := lower(NULLIF(btrim(_host), ''));
  new_username text := NULLIF(btrim(_username), '');
BEGIN
  SELECT * INTO STRICT cur FROM public.email_settings FOR UPDATE;

  -- Choosing Lovable keeps the SMTP details for a later switch back.
  IF _provider = 'lovable' THEN
    UPDATE public.email_settings SET provider = 'lovable' WHERE id = cur.id;
    RETURN;
  END IF;

  IF new_username IS NOT NULL AND _security = 'none' THEN
    RAISE EXCEPTION 'Inloggning på mailservern kräver krypterad anslutning.' USING ERRCODE = '22023';
  END IF;
  IF new_username IS NOT NULL AND _password_ciphertext IS NULL THEN
    IF cur.password_changed_at IS NULL THEN
      RAISE EXCEPTION 'Ange lösenordet till mailservern.' USING ERRCODE = '22023';
    END IF;
    -- A stored password must never be sent to another server than the one it was entered for.
    IF (cur.smtp_host, cur.smtp_port, cur.smtp_username) IS DISTINCT FROM (new_host, _port, new_username) THEN
      RAISE EXCEPTION 'Ange lösenordet igen när du byter server, port eller användarnamn.' USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.email_settings SET
    provider = _provider,
    sender_name = NULLIF(btrim(_sender_name), ''),
    sender_address = lower(NULLIF(btrim(_sender_address), '')),
    smtp_host = new_host,
    smtp_port = _port,
    smtp_security = _security,
    smtp_username = new_username,
    password_changed_at = CASE WHEN new_username IS NULL THEN NULL WHEN _password_ciphertext IS NOT NULL THEN now() ELSE cur.password_changed_at END
  WHERE id = cur.id;

  IF new_username IS NULL THEN
    DELETE FROM public.email_settings_credentials WHERE email_settings_id = cur.id;
  ELSIF _password_ciphertext IS NOT NULL THEN
    INSERT INTO public.email_settings_credentials (email_settings_id, password_ciphertext) VALUES (cur.id, _password_ciphertext)
      ON CONFLICT (email_settings_id) DO UPDATE SET password_ciphertext = EXCLUDED.password_ciphertext;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.save_email_settings(text, text, text, text, integer, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_email_settings(text, text, text, text, integer, text, text, text) TO service_role;