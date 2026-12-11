import { describe, expect, it } from 'vitest';
import { assertSafeHttpUrl, isPrivateOrReservedIp, sanitizeForLog } from '../engine/security.js';

describe('SSRF protection & log sanitization', () => {
  it('detects private and loopback IPv4 addresses', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });

  it('blocks localhost and non-http protocols', async () => {
    await expect(assertSafeHttpUrl('http://localhost:3001/api/health')).rejects.toThrow();
    await expect(assertSafeHttpUrl('http://127.0.0.1:8080/secret')).rejects.toThrow();
    await expect(assertSafeHttpUrl('file:///etc/passwd')).rejects.toThrow();
  });

  it('redacts sensitive keys and Bearer tokens in logs', () => {
    const sanitized = sanitizeForLog({
      authorization: 'Bearer super-secret-token',
      botToken: '12345:ABC',
      nested: { message: 'Authorization Bearer xyz123' },
    }) as Record<string, unknown>;

    expect(sanitized['authorization']).toBe('[REDACTED]');
    expect(sanitized['botToken']).toBe('[REDACTED]');
    expect((sanitized['nested'] as Record<string, unknown>)['message']).toContain('[REDACTED]');
  });
});
