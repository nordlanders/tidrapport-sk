import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { searchDeputyCandidates, type Person } from '@/lib/deputy-service';

interface PersonPickerProps {
  id: string;
  label: string;
  value: Person | null;
  onChange: (person: Person | null) => void;
  /** Only approvers and line managers. */
  managersOnly?: boolean;
  /** A person who must not be offered, such as the manager when picking the deputy. */
  excludeId?: string | null;
  disabled?: boolean;
}

/** Search and pick one person by name or email. */
export function PersonPicker({ id, label, value, onChange, managersOnly = false, excludeId, disabled }: PersonPickerProps) {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const results = useQuery({
    queryKey: ['deputy-candidates', term, managersOnly],
    queryFn: () => searchDeputyCandidates(term, managersOnly),
    enabled: !value && term.length >= 2,
  });
  const people = (results.data ?? []).filter((person) => person.id !== excludeId);

  if (value) {
    return (
      <div className="space-y-2">
        <span className="sk-form-label font-normal" id={`${id}-label`}>{label}</span>
        <div className="flex flex-wrap items-center gap-3" role="group" aria-labelledby={`${id}-label`}>
          <span className="flex flex-col">
            <span>{value.name}</span>
            <span className="text-small text-dark-secondary">{value.email}</span>
          </span>
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => { onChange(null); setSearch(''); }}>
            Ändra<span className="sr-only"> {label.toLowerCase()}</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="sk-form-label font-normal" htmlFor={id}>{label}</label>
      <input
        id={id}
        type="search"
        className="sk-form-input sk-form-input-md w-full"
        placeholder="Sök på namn eller e-post"
        autoComplete="off"
        value={search}
        disabled={disabled}
        onChange={(event) => setSearch(event.target.value)}
      />
      {term.length >= 2 && (
        <div aria-live="polite">
          {results.isPending && <p className="text-small text-dark-secondary">Söker…</p>}
          {results.error && <p className="text-small text-destructive" role="alert">Sökningen misslyckades. Försök igen.</p>}
          {results.data && people.length === 0 && <p className="text-small text-dark-secondary">Ingen person matchar sökningen.</p>}
          {people.length > 0 && (
            <ul className="flex flex-col gap-1" aria-label={`Träffar för ${label.toLowerCase()}`}>
              {people.map((person) => (
                <li key={person.id}>
                  <Button type="button" variant="ghost" className="h-auto w-full justify-start font-normal" onClick={() => { setSearch(''); onChange(person); }}>
                    <span className="flex flex-col items-start text-left">
                      <span>{person.name}</span>
                      <span className="text-small text-dark-secondary">{person.email}</span>
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
