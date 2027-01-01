import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, cairoToday, fillRatio, monthEnd, shortHours, weekStart } from './dates.ts';

test('week starts on Saturday', () => {
  assert.equal(weekStart('2027-01-01'), '2026-12-26');
  assert.equal(weekStart('2027-01-02'), '2027-01-02');
});

test('month and day arithmetic crosses years and leap days', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addMonths('2027-01-31', 1), '2027-02-01');
  assert.equal(monthEnd('2028-02-10'), '2028-02-29');
});

test('today follows Cairo, not UTC', () => {
  assert.equal(cairoToday(new Date('2026-12-31T23:00:00Z')), '2027-01-01');
});

test('calendar fill and hour labels', () => {
  assert.equal(fillRatio(0), 0);
  assert.equal(fillRatio(3 * 3600), 0.25);
  assert.equal(fillRatio(14 * 3600), 1);
  assert.equal(shortHours(12000), '3س 20د');
});
