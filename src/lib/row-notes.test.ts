import { describe, expect, it } from 'vitest';
import { canEditRowNotes, withSavedNote } from './row-notes';

describe('canEditRowNotes', () => {
  it.each(['submitted', 'approved'])('locks every row if the week contains %s time', status => {
    expect(canEditRowNotes([{ status: 'draft' }, { status }])).toBe(false);
  });
  it('allows notes in drafts and returned weeks', () => {
    expect(canEditRowNotes([{ status: 'draft' }, { status: 'returned' }])).toBe(true);
  });
  it('allows a note before any time has been registered', () => {
    expect(canEditRowNotes([])).toBe(true);
  });
});

describe('withSavedNote', () => {
  it('keeps the note on an absence row, whose current and legacy keys are the same', () => {
    expect(withSavedNote({}, 'abs::semester', 'abs::semester', 'Uttagen 30/12')).toEqual({ 'abs::semester': 'Uttagen 30/12' });
  });
  it('replaces a legacy note and leaves other rows alone', () => {
    expect(withSavedNote({ old: 'Gammal', other: 'Kvar' }, 'new', 'old', 'Ny')).toEqual({ new: 'Ny', other: 'Kvar' });
  });
  it('removes the note when it is emptied', () => {
    expect(withSavedNote({ 'abs::semester': 'Bort' }, 'abs::semester', 'abs::semester', ' ')).toEqual({});
  });
});
