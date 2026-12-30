import { describe, expect, it } from 'vitest';
import { readableManuals } from './manual-access';

describe('manuals per role', () => {
  it.each([
    ['an ordinary user', ['employee'], false, ['user']],
    ['a line manager', ['line_manager'], false, ['user', 'manager', 'portfolio']],
    ['an approver', ['approver'], false, ['user', 'manager']],
    ['an active deputy', ['employee'], true, ['user', 'manager']],
    ['economy', ['economy'], false, ['user', 'economy']],
    ['a portfolio manager', ['portfolio_manager'], false, ['user', 'portfolio']],
    ['an administrator', ['admin'], false, ['user', 'manager', 'economy', 'portfolio', 'admin']],
    ['several roles', ['economy', 'portfolio_manager'], false, ['user', 'economy', 'portfolio']],
  ])('gives %s the right manuals', (_name, roles, isDeputy, expected) => {
    expect(readableManuals({ roles, isDeputy })).toEqual(expected);
  });
});
