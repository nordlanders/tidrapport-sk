import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { projectTimeLabel } from '@/lib/project-cost-type';
import { matchesProjectPickerSearch, type SearchablePickerProject } from '@/lib/project-picker-search';
import { cn } from '@/lib/utils';

export interface PickerProject extends SearchablePickerProject {
  id: string;
  is_object_project: boolean;
}

interface ProjectPickerProps<T extends PickerProject> {
  projects: readonly T[];
  /** A project id, the absence value, or null when nothing is chosen. */
  value: string | null;
  absenceValue: string;
  placeholder: string;
  configurationItemText: (projectId: string) => string | null | undefined;
  onSelect: (value: string) => void;
}

const ABSENCE_LABEL = 'Frånvaro';
const GROUPS = [['Projekt', false], ['Objekt och CI', true]] as const;

const projectDetails = (project: PickerProject): string => [
  projectTimeLabel(project),
  project.pob_number ? `POB# ${project.pob_number}` : null,
  project.customer?.name,
  !project.is_capex && project.economic_project_number ? `#${project.economic_project_number}` : null,
].filter(Boolean).join(' — ');

/** One control for finding and choosing what to report time on: opens with the search field focused. */
export function ProjectPicker<T extends PickerProject>({
  projects, value, absenceValue, placeholder, configurationItemText, onSelect,
}: ProjectPickerProps<T>) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selectedName = value === absenceValue ? ABSENCE_LABEL : projects.find((project) => project.id === value)?.name;
  const matches = projects.filter((project) => matchesProjectPickerSearch(project, search, configurationItemText(project.id)));
  const showAbsence = ABSENCE_LABEL.toLocaleLowerCase('sv-SE').includes(search.trim().toLocaleLowerCase('sv-SE'));

  function changeOpen(next: boolean) {
    // Cleared on opening, so the full list does not flash while the closing animation runs.
    if (next) setSearch('');
    setOpen(next);
  }

  function choose(next: string) {
    changeOpen(false);
    if (next !== value) onSelect(next);
  }

  const mark = (id: string) => <Check aria-hidden className={cn('mr-2 h-4 w-4 shrink-0', id !== value && 'invisible')} />;

  const absence = showAbsence && (
    <CommandGroup>
      <CommandItem value={absenceValue} onSelect={() => choose(absenceValue)}>
        {mark(absenceValue)}{ABSENCE_LABEL}
      </CommandItem>
    </CommandGroup>
  );

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={selectedName ? `Välj projekt, valt: ${selectedName}` : 'Välj projekt'}
          className="w-full min-w-0 justify-between font-normal"
        >
          <span className="truncate">{selectedName ?? placeholder}</span>
          <ChevronsUpDown aria-hidden className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 sm:w-96" align="start">
        <Command shouldFilter={false} label="Projekt, objekt och CI">
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder="Sök på namn eller nummer"
            aria-label="Sök projekt eller objekt på namn, kund, projektnummer, POB-, objekt- eller CI-nummer"
          />
          <CommandList>
            <CommandEmpty>Inga projekt matchar sökningen.</CommandEmpty>
            {!search.trim() && absence}
            {GROUPS.map(([heading, isObject]) => {
              const options = matches.filter((project) => project.is_object_project === isObject);
              return options.length > 0 && (
                <CommandGroup key={heading} heading={heading}>
                  {options.map((project) => {
                    const details = projectDetails(project);
                    return (
                      <CommandItem key={project.id} value={project.id} onSelect={() => choose(project.id)}>
                        {mark(project.id)}
                        <span className="min-w-0">
                          <span className="block break-words">{project.name}</span>
                          {details && <span className="block break-words text-xs opacity-80">{details}</span>}
                        </span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              );
            })}
            {/* After the projects when searching, so Enter picks the best project match. */}
            {search.trim() && absence}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
