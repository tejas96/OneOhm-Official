import { addDays, todayIn } from '@oneohm/shared';
import { describe, expect, it } from 'vitest';
import { assertMoneyDate, assertNearDueDate, assertNotFuture, assertNotPast } from './dates';

const today = todayIn();

describe('dates people type', () => {
  it('takes money dates from the last 2 years and refuses the rest', () => {
    expect(() => assertMoneyDate(today, 'paidOn')).not.toThrow();
    expect(() => assertMoneyDate(addDays(today, -730), 'paidOn')).not.toThrow();
    expect(() => assertMoneyDate(null, 'paidOn')).not.toThrow();
    expect(() => assertMoneyDate(addDays(today, 1), 'paidOn')).toThrow(/future/);
    expect(() => assertMoneyDate(addDays(today, -731), 'paidOn')).toThrow(/2 years old/);
  });

  it('refuses a due date with a wrong year', () => {
    expect(() => assertNearDueDate(addDays(today, 60), 'dueOn')).not.toThrow();
    expect(() => assertNearDueDate('2019-01-01', 'dueOn')).toThrow(/2 years old/);
    expect(() => assertNearDueDate(addDays(today, 731), 'dueOn')).toThrow(/too far away/);
  });

  it('knows what already happened from what is still to come', () => {
    expect(() => assertNotFuture(addDays(today, 1), 'receivedOn')).toThrow();
    expect(() => assertNotPast(addDays(today, -1), 'dueDate')).toThrow();
    expect(() => assertNotPast(today, 'dueDate')).not.toThrow();
  });
});
