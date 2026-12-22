import { describe, expect, it } from 'vitest';
import { delegationStatus, isDelegationActive, validateDelegation } from './deputy';

const today = '2026-12-22';
const period = (startsOn: string, endsOn: string, isActive = true) => ({ startsOn, endsOn, isActive });

describe('delegationStatus', () => {
  it('is active on the first and the last day', () => {
    expect(delegationStatus(period('2026-12-22', '2026-12-31'), today)).toBe('active');
    expect(delegationStatus(period('2026-12-01', '2026-12-22'), today)).toBe('active');
  });
  it('is upcoming before the first day', () => {
    expect(delegationStatus(period('2026-12-23', '2026-12-31'), today)).toBe('upcoming');
  });
  it('is ended the day after the last day, also when paused', () => {
    expect(delegationStatus(period('2026-12-01', '2026-12-21'), today)).toBe('ended');
    expect(delegationStatus(period('2026-12-01', '2026-12-21', false), today)).toBe('ended');
  });
  it('gives no rights while paused', () => {
    expect(delegationStatus(period('2026-12-01', '2026-12-31', false), today)).toBe('paused');
    expect(isDelegationActive(period('2026-12-01', '2026-12-31', false), today)).toBe(false);
    expect(isDelegationActive(period('2026-12-01', '2026-12-31'), today)).toBe(true);
  });
});

describe('validateDelegation', () => {
  const valid = { delegatorId: 'chef', delegateId: 'vikarie', startsOn: '2026-12-22', endsOn: '2027-01-08' };
  it('accepts a period that starts today', () => {
    expect(validateDelegation(valid, today)).toBeNull();
  });
  it('requires a manager and a deputy', () => {
    expect(validateDelegation({ ...valid, delegatorId: null }, today)).toBe('Välj vilken chef som ska ha en vikarie.');
    expect(validateDelegation({ ...valid, delegateId: null }, today)).toBe('Välj en vikarie.');
  });
  it('never lets a manager be their own deputy', () => {
    expect(validateDelegation({ ...valid, delegateId: 'chef' }, today)).toBe('Chefen kan inte vara sin egen vikarie.');
  });
  it('requires both dates in order', () => {
    expect(validateDelegation({ ...valid, endsOn: '' }, today)).toBe('Ange både från- och tilldatum.');
    expect(validateDelegation({ ...valid, endsOn: '2026-12-21', startsOn: '2026-12-22' }, today)).toBe('Tilldatum kan inte vara före fråndatum.');
  });
  it('rejects a period that has already ended', () => {
    expect(validateDelegation({ ...valid, startsOn: '2026-12-01', endsOn: '2026-12-21' }, today)).toBe('Tilldatumet har redan passerat.');
  });
});
