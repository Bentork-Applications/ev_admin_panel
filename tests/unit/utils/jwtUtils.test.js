import { describe, it } from 'node:test';
import assert from 'node:assert';
import { safeDecodeJwt, extractRoleFromToken, getAuthenticatedUserRole, isAdminRole } from '../../../src/utils/jwtUtils.js';

describe('jwtUtils - Safe JWT Decoding and Role Extraction', () => {
  it('returns null for empty, null, or non-string token inputs', () => {
    assert.strictEqual(safeDecodeJwt(null), null);
    assert.strictEqual(safeDecodeJwt(undefined), null);
    assert.strictEqual(safeDecodeJwt(''), null);
    assert.strictEqual(safeDecodeJwt(12345), null);
    assert.strictEqual(safeDecodeJwt({}), null);
  });

  it('returns null for malformed tokens without period separators', () => {
    assert.strictEqual(safeDecodeJwt('invalid_token_without_dots'), null);
  });

  it('correctly decodes standard base64 encoded JWT payload', () => {
    const payload = { sub: 'sales_user_1', role: 'SALES_ADMIN', name: 'John Sales' };
    const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
    const token = `header.${base64Payload}.signature`;

    const decoded = safeDecodeJwt(token);
    assert.deepStrictEqual(decoded, payload);
  });

  it('correctly decodes URL-safe base64 tokens with dashes, underscores, and missing padding', () => {
    const payload = { sub: 'sales@example.com', authorities: ['ROLE_SALES_ADMIN'] };
    const base64Url = Buffer.from(JSON.stringify(payload))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const token = `eyJhbGciOiJIUzI1NiJ9.${base64Url}.fake_signature`;

    const decoded = safeDecodeJwt(token);
    assert.deepStrictEqual(decoded, payload);
  });

  it('extracts SALES_ADMIN role when authorities contain SALES', () => {
    const payload = { authorities: ['ROLE_SALES_ADMIN'] };
    const base64 = Buffer.from(JSON.stringify(payload)).toString('base64');
    const token = `h.${base64}.s`;

    assert.strictEqual(extractRoleFromToken(token), 'SALES_ADMIN');
  });

  it('extracts ADMIN role when authorities contain ADMIN and not SALES', () => {
    const payload = { authorities: ['ROLE_ADMIN'] };
    const base64 = Buffer.from(JSON.stringify(payload)).toString('base64');
    const token = `h.${base64}.s`;

    assert.strictEqual(extractRoleFromToken(token), 'ADMIN');
  });

  it('prioritizes SALES_ADMIN if SALES is present in composite authorities', () => {
    const payload = { authorities: ['ROLE_ADMIN', 'ROLE_SALES'] };
    const base64 = Buffer.from(JSON.stringify(payload)).toString('base64');
    const token = `h.${base64}.s`;

    assert.strictEqual(extractRoleFromToken(token), 'SALES_ADMIN');
  });

  it('extracts role from payload.role string attribute', () => {
    const payload = { role: 'sales_admin' };
    const base64 = Buffer.from(JSON.stringify(payload)).toString('base64');
    const token = `h.${base64}.s`;

    assert.strictEqual(extractRoleFromToken(token), 'SALES_ADMIN');
  });

  it('extracts role from payload.roles array attribute', () => {
    const payload = { roles: ['PRODUCTION_ADMIN'] };
    const base64 = Buffer.from(JSON.stringify(payload)).toString('base64');
    const token = `h.${base64}.s`;

    assert.strictEqual(extractRoleFromToken(token), 'PRODUCTION_ADMIN');
  });

  it('returns empty string when token is invalid or contains no recognizable role', () => {
    assert.strictEqual(extractRoleFromToken('invalid.token.here'), '');
    assert.strictEqual(extractRoleFromToken(''), '');
    assert.strictEqual(extractRoleFromToken(null), '');

    const emptyPayload = { user: 'guest' };
    const base64 = Buffer.from(JSON.stringify(emptyPayload)).toString('base64');
    assert.strictEqual(extractRoleFromToken(`h.${base64}.s`), '');
  });

  it('identifies ADMIN roles accurately via isAdminRole', () => {
    assert.strictEqual(isAdminRole('ADMIN'), true);
    assert.strictEqual(isAdminRole('super_admin'), true);
    assert.strictEqual(isAdminRole('ADMINISTRATOR'), true);
    assert.strictEqual(isAdminRole('SALES_ADMIN'), false);
    assert.strictEqual(isAdminRole(''), false);
  });

  it('resolves role from JWT token first and falls back to localStorage userRole', () => {
    const originalStorage = globalThis.localStorage;
    const payload = { authorities: ['SALES_ADMIN'] };
    const token = `h.${Buffer.from(JSON.stringify(payload)).toString('base64')}.s`;
    globalThis.localStorage = {
      getItem: (k) => (k === 'token' ? token : k === 'userRole' ? 'ADMIN' : null)
    };
    assert.strictEqual(getAuthenticatedUserRole(), 'SALES_ADMIN');

    globalThis.localStorage = {
      getItem: (k) => (k === 'userRole' ? 'admin' : null)
    };
    assert.strictEqual(getAuthenticatedUserRole(), 'ADMIN');

    globalThis.localStorage = originalStorage;
  });
});

