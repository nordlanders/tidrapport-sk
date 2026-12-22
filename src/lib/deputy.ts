// Rules for deputies who review time on behalf of an approver or line manager.
// The database function approver_can_access_user decides access; this module mirrors it for display only.

export interface Delegation {
  id: string;
  delegatorId: string;
  delegateId: string;
  /** First day of the assignment, YYYY-MM-DD. */
  startsOn: string;
  /** Last day of the assignment, YYYY-MM-DD (inclusive). */
  endsOn: string;
  isActive: boolean;
}

export type DelegationStatus = 'active' | 'upcoming' | 'paused' | 'ended';

export const DELEGATION_STATUS_LABELS: Record<DelegationStatus, string> = {
  active: 'Pågår',
  upcoming: 'Kommande',
  paused: 'Pausad',
  ended: 'Avslutad',
};

type DelegationPeriod = Pick<Delegation, 'startsOn' | 'endsOn' | 'isActive'>;

/** A passed end date wins over a pause; both dates are inclusive. */
export function delegationStatus(delegation: DelegationPeriod, today: string): DelegationStatus {
  if (delegation.endsOn < today) return 'ended';
  if (!delegation.isActive) return 'paused';
  if (delegation.startsOn > today) return 'upcoming';
  return 'active';
}

/** True when the deputy holds the manager's review rights today. */
export const isDelegationActive = (delegation: DelegationPeriod, today: string): boolean =>
  delegationStatus(delegation, today) === 'active';

export interface DelegationInput {
  delegatorId: string | null;
  delegateId: string | null;
  startsOn: string;
  endsOn: string;
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Returns a message for the first problem, or null when the assignment can be saved. */
export function validateDelegation(input: DelegationInput, today: string): string | null {
  if (!input.delegatorId) return 'Välj vilken chef som ska ha en vikarie.';
  if (!input.delegateId) return 'Välj en vikarie.';
  if (input.delegatorId === input.delegateId) return 'Chefen kan inte vara sin egen vikarie.';
  if (!isoDate.test(input.startsOn) || !isoDate.test(input.endsOn)) return 'Ange både från- och tilldatum.';
  if (input.endsOn < input.startsOn) return 'Tilldatum kan inte vara före fråndatum.';
  if (input.endsOn < today) return 'Tilldatumet har redan passerat.';
  return null;
}
