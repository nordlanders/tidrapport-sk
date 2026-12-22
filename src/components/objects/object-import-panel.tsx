import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog, DataTable } from '@/design-system/sundsvall-design-system-e0288b';
import { OBJECT_IMPORT_MAX_ROWS, type ObjectImportOrganization, type ObjectImportPreview, type ObjectRow } from '@/lib/object-register';
import { downloadObjectImportTemplate, importObjects, readObjectImportFile, type ObjectImportResult } from '@/lib/object-register-service';

interface ObjectImportPanelProps {
  organizations: ObjectImportOrganization[];
  existing: ObjectRow[];
  onClose: () => void;
  onImported: () => void;
}

export function ObjectImportPanel({ organizations, existing, onClose, onImported }: ObjectImportPanelProps) {
  const [rows, setRows] = useState<ObjectImportPreview[]>([]);
  const [results, setResults] = useState<ObjectImportResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState(0);
  const readyRows = rows.filter(row => !row.issue);
  const imported = results.length > 0;

  async function loadFile(file: File) {
    setRows([]); setResults([]); setError(''); setProgress(0); setBusy(true);
    try { setRows(await readObjectImportFile(file, organizations, existing)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Kunde inte läsa filen.'); }
    finally { setBusy(false); }
  }

  async function runImport() {
    setConfirming(false); setBusy(true); setError('');
    try { setResults(await importObjects(readyRows, setProgress)); }
    catch { setError('Importen avbröts. Kontrollera listan innan du försöker igen.'); }
    finally { setBusy(false); onImported(); }
  }

  const displayRows = rows.map(row => {
    const result = results.find(item => item.rowNumber === row.rowNumber);
    return {
      rowNumber: row.rowNumber, ciNumber: row.ciNumber || '–', name: row.name || '–', organizationName: row.organizationName || '–', objectNumber: row.objectNumber || '–',
      status: result ? (result.status === 'created' ? 'Importerad' : 'Fel') : row.issue ? 'Importeras inte' : imported ? 'Inte importerad' : 'Redo',
      message: result?.status === 'error' ? result.message : row.issue,
    };
  });
  const createdCount = results.filter(result => result.status === 'created').length;
  const buttonClass = 'sk-btn sk-btn-md sk-btn-secondary';

  return (
    <Card role="region" aria-label="Importera objekt">
      <CardHeader>
        <CardTitle>Importera objekt</CardTitle>
        <CardDescription>Ladda upp Excel eller CSV, kontrollera raderna och bekräfta importen. Högst {OBJECT_IMPORT_MAX_ROWS} objekt och 2 MB per fil.</CardDescription>
      </CardHeader>
      <CardContent>
      <div className="flex flex-col gap-[var(--sk-spacing-16)] text-dark-primary">
        <div className="flex flex-wrap gap-[var(--sk-spacing-12)]">
          <button type="button" className={buttonClass} onClick={downloadObjectImportTemplate}>Ladda ner Excel-mall</button>
          <button type="button" className={buttonClass} disabled={busy} onClick={onClose}>Stäng importen</button>
        </div>
        <p className="text-small text-dark-secondary">
          Kolumner: CI nummer, Systemnamn, Systemägare, Systemförvaltare, Organisation och Objektnummer. Systemnamn är obligatoriskt, liksom minst ett av CI nummer och Objektnummer.
          Objektnummer har exakt sju siffror, och organisationen anges med sitt exakta namn. Tjänstetyp och kund lägger du till på objektet efter importen.
        </p>
        <label htmlFor="object-import-file" className="text-small">Välj Excel- eller CSV-fil</label>
        <input id="object-import-file" type="file" accept=".xlsx,.csv" className="sk-form-input sk-form-input-md" disabled={busy || imported}
          onChange={event => { const file = event.target.files?.[0]; if (file) void loadFile(file); event.target.value = ''; }} />
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">{rows.length ? `Importerar: ${progress} av ${readyRows.length} behandlade. Stäng inte sidan.` : 'Läser filen…'}</p>}
        {rows.length > 0 && <>
          <p role="status">
            {imported ? `${createdCount} importerade, ${results.length - createdCount} fel, ${rows.length - readyRows.length} överhoppade.`
              : `${readyRows.length} redo att importera, ${rows.length - readyRows.length} importeras inte.`}
          </p>
          <div className="overflow-x-auto">
            <DataTable caption="Förhandsgranskning av objektimport" rows={displayRows} columns={[
              { key: 'rowNumber', label: 'Rad' }, { key: 'ciNumber', label: 'CI-nummer' }, { key: 'name', label: 'Systemnamn' },
              { key: 'organizationName', label: 'Organisation' }, { key: 'objectNumber', label: 'Objektnummer' }, { key: 'status', label: 'Status' }, { key: 'message', label: 'Meddelande' },
            ]} pageSize={10} />
          </div>
          <p className="text-small text-dark-secondary">Objekt som redan finns i registret ändras aldrig av importen.</p>
          {!imported && (
            <div className="flex flex-wrap gap-[var(--sk-spacing-12)]">
              <button type="button" className="sk-btn sk-btn-md sk-btn-primary" data-color="vattjom" disabled={busy || readyRows.length === 0} onClick={() => setConfirming(true)}>
                Importera {readyRows.length} objekt
              </button>
            </div>
          )}
        </>}
      </div>
      </CardContent>
      <ConfirmDialog show={confirming} title="Bekräfta objektimport"
        message={`${readyRows.length} nya objekt ska läggas till. ${rows.length - readyRows.length} rader hoppas över. Befintliga objekt ändras inte.`}
        confirmLabel="Importera objekt" onConfirm={() => void runImport()} onCancel={() => setConfirming(false)} />
    </Card>
  );
}
