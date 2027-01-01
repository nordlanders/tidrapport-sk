export const ROW_NOTES_LOCKED_MESSAGE = 'Radkommentarer är låsta i inskickade och godkända veckor. Be granskaren skicka tillbaka veckan först.';

export function canEditRowNotes(entries: ReadonlyArray<{ status: string }>): boolean {
  return !entries.some(entry => entry.status === 'submitted' || entry.status === 'approved');
}

/**
 * The week's notes after saving one row's note; an empty note removes it.
 * Absence rows have the same current and legacy key, so the legacy key is dropped before the note is set.
 */
export function withSavedNote(
  notes: Readonly<Record<string, string>>, key: string, legacyKey: string, note: string,
): Record<string, string> {
  const next = { ...notes };
  delete next[legacyKey];
  delete next[key];
  if (note.trim() !== '') next[key] = note;
  return next;
}
