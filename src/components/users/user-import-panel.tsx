import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ConfirmDialog, DashboardCard, DataTable } from '@/design-system/sundsvall-design-system-e0288b';
import { downloadImportTemplate, readImportFile, type ImportPreview, type ImportResult } from '@/lib/user-import';
import { downloadImportResults, fetchImportOrganizations, submitUserImport } from '@/lib/user-import-service';

interface UserImportPanelProps { onClose: () => void; onImported: () => void; }
export function UserImportPanel({ onClose, onImported }: UserImportPanelProps) {
  const organizations = useQuery({ queryKey: ['user-import-organizations'], queryFn: fetchImportOrganizations });
  const [rows, setRows] = useState<ImportPreview[]>([]);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [closing, setClosing] = useState(false);
  const [checked, setChecked] = useState(false);
  const [progress, setProgress] = useState(0);
  const readyRows = rows.filter(row => !row.issue);

  async function loadFile(file: File) {
    setRows([]); setResults([]); setChecked(false); setError(''); setBusy(true); setProgress(0);
    try {
      const preview = await readImportFile(file, organizations.data ?? []);
      setRows(preview);
      const validRows = preview.filter(row => !row.issue);
      const validation = validRows.length ? await submitUserImport(validRows, true) : [];
      setRows(preview.map(row => {
        const result = validation.find(item => item.rowNumber === row.rowNumber);
        return { ...row, issue: result && result.status !== 'ready' ? result.message : row.issue };
      }));
      setChecked(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Kunde inte läsa filen.'); }
    finally { setBusy(false); }
  }
  async function importUsers() {
    setConfirmed(false); setBusy(true); setError('');
    const completed: ImportResult[] = rows.filter(row => row.issue).map(row => ({ rowNumber: row.rowNumber, email: row.email, status: 'skipped', message: row.issue }));
    try {
      for (const [index, row] of readyRows.entries()) {
        // One bounded call per user keeps progress accurate and preserves prior credentials on failure.
        const response = await submitUserImport([row], false);
        completed.push(...response);
        setResults([...completed]); setProgress(index + 1);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Importen avbröts.');
      for (const row of readyRows.filter(row => !completed.some(result => result.rowNumber === row.rowNumber))) {
        completed.push({ rowNumber: row.rowNumber, email: row.email, status: 'error', message: 'Inte bekräftad. Kontrollera användarlistan innan ny import.' });
      }
    } finally {
      setResults([...completed].sort((a, b) => a.rowNumber - b.rowNumber)); setBusy(false); onImported();
    }
  }
  const displayRows = rows.map(row => {
    const result = results.find(item => item.rowNumber === row.rowNumber);
    return { rowNumber: row.rowNumber, fullName: row.fullName, email: row.email, organizationName: row.organizationName, roleName: row.roleName,
      status: result ? result.status === 'created' ? 'Skapad' : result.status === 'error' ? 'Fel' : 'Överhoppad' : row.issue ? 'Importeras inte' : 'Redo',
      message: result?.message ?? row.issue };
  });
  const buttonClass = 'sk-btn sk-btn-md sk-btn-secondary';
  return (
    <DashboardCard title="Importera användare" description="Ladda upp Excel eller CSV, kontrollera raderna och bekräfta importen. Högst 100 användare och 2 MB per fil."
      actions={<button type="button" className={buttonClass} disabled={busy} onClick={() => results.length ? setClosing(true) : onClose()}>Stäng importen</button>}>
      <div className="flex flex-col gap-[var(--sk-spacing-16)] text-dark-primary">
        <div className="flex flex-wrap gap-[var(--sk-spacing-12)]">
          <button type="button" className={buttonClass} onClick={downloadImportTemplate}>Ladda ner Excel-mall</button>
        </div>
        <p className="text-small text-dark-secondary">Kolumner: Namn, E-post, Organisation och valfri Roll. Ange organisationens exakta namn eller ID. Roll kan vara Medarbetare, Linjechef eller Godkännare; tomt värde ger Medarbetare. Godkännare får sina ansvarsorganisationer separat under Användare.</p>
        <label htmlFor="user-import-file" className="text-small">Välj Excel- eller CSV-fil</label>
        <input id="user-import-file" type="file" accept=".xlsx,.csv" className="sk-form-input sk-form-input-md" disabled={busy || organizations.isLoading || !!organizations.error || results.length > 0}
          onChange={event => { const file = event.target.files?.[0]; if (file) void loadFile(file); event.target.value = ''; }} />
        {organizations.isLoading && <p role="status">Läser organisationer…</p>}
        {organizations.error && <div role="alert"><p>Kunde inte läsa organisationerna.</p><button type="button" className={buttonClass} onClick={() => void organizations.refetch()}>Försök igen</button></div>}
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">{checked ? `Importerar: ${progress} av ${readyRows.length} behandlade.` : 'Kontrollerar filen och befintliga användare…'} Stäng inte sidan.</p>}
        {rows.length > 0 && <>
          <p role="status">{results.length ? `${results.filter(result => result.status === 'created').length} skapade, ${results.filter(result => result.status === 'skipped').length} överhoppade, ${results.filter(result => result.status === 'error').length} fel.` : `${readyRows.length} redo att importera, ${rows.length - readyRows.length} importeras inte.`}</p>
          <div className="overflow-x-auto">
            <DataTable caption="Förhandsgranskning av användarimport" rows={displayRows} columns={[
              { key: 'rowNumber', label: 'Rad' }, { key: 'fullName', label: 'Namn' }, { key: 'email', label: 'E-post' },
              { key: 'organizationName', label: 'Organisation' }, { key: 'roleName', label: 'Roll' }, { key: 'status', label: 'Status' }, { key: 'message', label: 'Meddelande' },
            ]} pageSize={10} />
          </div>
          <p className="text-small text-dark-secondary">Befintliga användare ändras aldrig. Varje nytt konto får ett unikt startlösenord och måste byta det vid första inloggningen. Inga mejl skickas.</p>
          <p className="text-small text-dark-secondary">Resultatfilen innehåller startlösenord i klartext och är inte krypterad. Ladda ner den innan du lämnar sidan, förvara den säkert och dela bara rätt lösenord med rätt person. Förlorade startlösenord måste ersättas via Sätt lösenord.</p>
          <div className="flex flex-wrap gap-[var(--sk-spacing-12)]">
            {results.length === 0 ? <button type="button" className="sk-btn sk-btn-md sk-btn-primary" data-color="vattjom" disabled={busy || !checked || readyRows.length === 0} onClick={() => setConfirmed(true)}>Importera {readyRows.length} användare</button>
              : <button type="button" className={buttonClass} disabled={busy} onClick={() => downloadImportResults(rows, results)}>Ladda ner resultat och startlösenord</button>}
          </div>
        </>}
      </div>
      <ConfirmDialog show={confirmed} title="Bekräfta användarimport" message={`${readyRows.length} nya användare ska skapas. ${rows.length - readyRows.length} rader hoppas över. Befintliga användare ändras inte. Ladda ner startlösenorden efter importen.`} confirmLabel="Importera användare" onConfirm={() => void importUsers()} onCancel={() => setConfirmed(false)} />
      <ConfirmDialog show={closing} title="Stäng importresultatet?" message="Har du laddat ner resultatfilen? Startlösenorden försvinner när du stänger importen och kan inte hämtas igen." confirmLabel="Stäng importen" onConfirm={onClose} onCancel={() => setClosing(false)} />
    </DashboardCard>
  );
}
