import { describe, expect, it } from 'vitest';
import { withSavedNote } from './row-notes';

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
