import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmToken } from './confirmLink.ts';

test('reads the activation token only from a confirm link', () => {
  assert.equal(confirmToken('#/confirm?token_hash=abc123&type=email'), 'abc123');
  assert.equal(confirmToken('#/confirm?type=email'), null);
  assert.equal(confirmToken('#/room/ABC234'), null);
  assert.equal(confirmToken(''), null);
});
