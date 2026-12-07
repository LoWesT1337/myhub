import { describe, expect, it } from 'vitest';
import { formatBytes, formatTimeRemaining, getQuotaPercent } from './dropUtils';

describe('Quick Drop utilities', () => {
  it('formats byte sizes in metric-friendly units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.00 MB');
  });

  it('formats remaining TTL countdown accurately', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    expect(formatTimeRemaining('2026-12-07T11:59:00Z', now)).toBe('Expired');
    expect(formatTimeRemaining('2026-12-07T12:45:00Z', now)).toBe('45m left');
    expect(formatTimeRemaining('2026-12-07T15:30:00Z', now)).toBe('3h 30m left');
    expect(formatTimeRemaining('2026-12-10T14:00:00Z', now)).toBe('3d 2h left');
  });

  it('computes bounded storage quota percentage', () => {
    expect(getQuotaPercent(0, 500)).toBe(0);
    expect(getQuotaPercent(125, 500)).toBe(25);
    expect(getQuotaPercent(900, 500)).toBe(100);
  });
});
