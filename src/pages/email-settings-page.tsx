import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { LoadingState, PageHeader } from '@/design-system/sundsvall-design-system-e0288b';
import {
  emailFormProblem, hostedPortNote, LOVABLE_EMAIL_NOT_READY_MESSAGE, LOVABLE_EMAIL_READY, needsPassword, portForSecurity, SMTP_SECURITY_OPTIONS,
  toEmailForm, toSmtpSecurity, type EmailProvider, type EmailSettings, type EmailSettingsForm,
} from '@/lib/email-settings';
import { fetchEmailSettings, saveEmailSettings, sendTestEmail } from '@/lib/email-settings-service';

const QUERY_KEY = ['email-settings'];
const FIELD_CLASS = 'flex flex-col gap-[var(--sk-spacing-8)]';
const INPUT_CLASS = 'sk-form-input sk-form-input-md w-full';
const PROVIDERS: readonly { value: EmailProvider; label: string; description: string }[] = [
  { value: 'lovable', label: 'Lovables e-post (standard)', description: 'Följer med Lovable och skickar från er egen e-postdomän. Passar när appen körs hos Lovable.' },
  { value: 'smtp', label: 'Egen mailserver (SMTP)', description: 'Skickar genom er egen mailserver. Passar när ni kör en egen installation.' },
];

function EmailSettingsEditor({ saved }: { saved: EmailSettings }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EmailSettingsForm>(() => toEmailForm(saved));
  const isSmtp = form.provider === 'smtp';
  const initial = toEmailForm(saved);
  const isDirty = (Object.keys(form) as (keyof EmailSettingsForm)[]).some((key) => form[key] !== initial[key]);
  const portNote = hostedPortNote(Number(form.port));
  const canSend = saved.provider === 'smtp' || LOVABLE_EMAIL_READY;

  const test = useMutation({ mutationFn: sendTestEmail });
  const save = useMutation({
    mutationFn: async (values: EmailSettingsForm) => {
      const problem = emailFormProblem(values, saved);
      if (problem) throw new Error(problem);
      await saveEmailSettings(values);
      const fresh = await queryClient.fetchQuery({ queryKey: QUERY_KEY, queryFn: fetchEmailSettings, staleTime: 0 });
      setForm(toEmailForm(fresh));
    },
  });
  const change = (values: Partial<EmailSettingsForm>) => { save.reset(); test.reset(); setForm((current) => ({ ...current, ...values })); };

  return <div className="flex max-w-2xl flex-col gap-[var(--sk-spacing-32)]">
    <form noValidate className="flex flex-col gap-[var(--sk-spacing-24)]" onSubmit={(event) => { event.preventDefault(); test.reset(); save.mutate(form); }}>
      <fieldset disabled={save.isPending} className="flex flex-col gap-[var(--sk-spacing-16)]">
        <legend className="sk-form-label mb-[var(--sk-spacing-12)]">Skicka e-post med</legend>
        {PROVIDERS.map((provider) => <div key={provider.value} className="flex items-start gap-[var(--sk-spacing-12)]">
          <input type="radio" id={`email-provider-${provider.value}`} name="email-provider" className="sk-form-radio" value={provider.value}
            checked={form.provider === provider.value} aria-describedby={`email-provider-${provider.value}-description`} onChange={() => change({ provider: provider.value })} />
          <div>
            <label htmlFor={`email-provider-${provider.value}`}>{provider.label}</label>
            <p id={`email-provider-${provider.value}-description`} className="text-small text-dark-secondary">{provider.description}</p>
          </div>
        </div>)}
        {!isSmtp && !LOVABLE_EMAIL_READY && <p role="note">{LOVABLE_EMAIL_NOT_READY_MESSAGE}</p>}
      </fieldset>

      {isSmtp && <fieldset disabled={save.isPending} className="flex flex-col gap-[var(--sk-spacing-16)]">
        <legend className="sr-only">Mailserver och avsändare</legend>
        <div className={FIELD_CLASS}>
          <label className="sk-form-label" htmlFor="email-sender-name">Avsändarnamn</label>
          <input id="email-sender-name" className={INPUT_CLASS} maxLength={100} value={form.senderName} onChange={(event) => change({ senderName: event.target.value })} />
        </div>
        <div className={FIELD_CLASS}>
          <label className="sk-form-label" htmlFor="email-sender-address">Avsändaradress</label>
          <input id="email-sender-address" type="email" autoComplete="off" required maxLength={254} className={INPUT_CLASS} value={form.senderAddress} onChange={(event) => change({ senderAddress: event.target.value })} />
        </div>
        <div className={FIELD_CLASS}>
          <label className="sk-form-label" htmlFor="email-host">Mailserver</label>
          <input id="email-host" autoComplete="off" spellCheck={false} required maxLength={253} className={INPUT_CLASS} aria-describedby="email-host-help" value={form.host} onChange={(event) => change({ host: event.target.value })} />
          <p id="email-host-help" className="text-small text-dark-secondary">Serverns namn eller IP-adress, till exempel smtp.dindomän.se.</p>
        </div>
        <div className="grid gap-[var(--sk-spacing-16)] sm:grid-cols-2">
          <div className={FIELD_CLASS}>
            <label className="sk-form-label" htmlFor="email-security">Kryptering</label>
            <select id="email-security" className="sk-form-select sk-form-select-md w-full" value={form.security} onChange={(event) => {
              const security = toSmtpSecurity(event.target.value);
              change({ security, port: portForSecurity(form.port, security) });
            }}>
              {SMTP_SECURITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
          <div className={FIELD_CLASS}>
            <label className="sk-form-label" htmlFor="email-port">Port</label>
            <input id="email-port" inputMode="numeric" autoComplete="off" required maxLength={5} className={INPUT_CLASS} aria-describedby={portNote ? 'email-port-note' : undefined} value={form.port} onChange={(event) => change({ port: event.target.value })} />
          </div>
        </div>
        {portNote && <p id="email-port-note" className="text-small text-dark-secondary">{portNote}</p>}
        <div className={FIELD_CLASS}>
          <label className="sk-form-label" htmlFor="email-username">Användarnamn</label>
          <input id="email-username" autoComplete="off" spellCheck={false} maxLength={254} className={INPUT_CLASS} aria-describedby="email-username-help" value={form.username} onChange={(event) => change({ username: event.target.value })} />
          <p id="email-username-help" className="text-small text-dark-secondary">Lämna tomt om mailservern inte kräver inloggning.</p>
        </div>
        {form.username.trim() && <div className={FIELD_CLASS}>
          <label className="sk-form-label" htmlFor="email-password">Lösenord</label>
          <input id="email-password" type="password" autoComplete="new-password" maxLength={500} required={needsPassword(form, saved)} className={INPUT_CLASS} aria-describedby="email-password-help" value={form.password} onChange={(event) => change({ password: event.target.value })} />
          <p id="email-password-help" className="text-small text-dark-secondary">
            {!saved.hasPassword ? 'Lösenordet sparas krypterat och kan inte visas igen.'
              : needsPassword(form, saved) ? 'Ange lösenordet igen när du byter server, port eller användarnamn.'
                : 'Ett lösenord är sparat. Lämna fältet tomt för att behålla det.'}
          </p>
        </div>}
      </fieldset>}

      {save.isError && <p role="alert">{save.error.message}</p>}
      {save.isSuccess && <p role="status">E-postinställningarna är sparade.</p>}
      <div>
        <button type="submit" data-color="vattjom" className="sk-btn sk-btn-md sk-btn-primary" disabled={save.isPending || !isDirty}>{save.isPending ? 'Sparar…' : 'Spara'}</button>
      </div>
    </form>

    {canSend && <section aria-labelledby="email-test-heading" className={FIELD_CLASS}>
      <h2 id="email-test-heading" className="text-h4-md">Testa inställningarna</h2>
      <p>{isDirty ? 'Spara ändringarna först. Testet använder de sparade inställningarna.' : 'Skicka ett testmejl till din egen e-postadress med de sparade inställningarna.'}</p>
      <div>
        <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" disabled={isDirty || test.isPending || save.isPending} onClick={() => { save.reset(); test.mutate(); }}>
          {test.isPending ? 'Skickar…' : 'Skicka testmejl'}
        </button>
      </div>
      {test.isError && <p role="alert">{test.error.message}</p>}
      {test.isSuccess && <p role="status">Mailservern tog emot testmejlet till {test.data}. Kontrollera att det kommer fram.</p>}
    </section>}
  </div>;
}

export function EmailSettingsPage() {
  const settings = useQuery({ queryKey: QUERY_KEY, queryFn: fetchEmailSettings, refetchOnWindowFocus: false });
  return <ProtectedPage requireAdmin>
    <PageHeader title="E-postserver" description="Välj vilken mailserver som används för mejl från Tidrapportering. När en e-postserver är uppsatt kan appen skicka påminnelser om passerade veckor som inte skickats in och besked när en vecka skickas tillbaka. Mejl om inloggning och kontobekräftelse skickas av inloggningstjänsten och påverkas inte." />
    {settings.data ? <EmailSettingsEditor saved={settings.data} />
      : settings.error ? <div role="alert" className="flex flex-col items-start gap-[var(--sk-spacing-12)]">
        <p>Kunde inte läsa e-postinställningarna.</p>
        <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" onClick={() => { void settings.refetch(); }}>Försök igen</button>
      </div> : <LoadingState />}
  </ProtectedPage>;
}
