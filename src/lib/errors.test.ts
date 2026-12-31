import { test } from 'node:test';
import assert from 'node:assert/strict';
import { errorCode, friendlyError, isNetworkError } from './errors.ts';

test('database error codes are recognised', () => {
  assert.equal(errorCode(new Error('ROOM_FULL')), 'ROOM_FULL');
  assert.equal(errorCode(new Error('something else')), null);
  assert.equal(friendlyError(new Error('NOT_FOUNDER')), 'ده لصاحب الروم بس');
});

test('auth and network errors become Arabic messages', () => {
  assert.equal(friendlyError(new Error('Invalid login credentials')), 'الإيميل أو الباسورد غلط');
  assert.ok(isNetworkError(new Error('Failed to fetch')));
  assert.ok(!isNetworkError(new Error('ROOM_FULL')));
});
