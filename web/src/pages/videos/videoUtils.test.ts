import { describe, expect, it } from 'vitest';
import { detectPlatformFromUrl, formatDuration, formatStorageSize } from './videoUtils';

describe('Video Vault utilities', () => {
  it('detects Instagram, YouTube Shorts, and TikTok URLs and rejects others', () => {
    expect(detectPlatformFromUrl('https://www.instagram.com/reel/C12345abc/')).toBe('instagram');
    expect(detectPlatformFromUrl('https://youtube.com/shorts/abc123XYZ')).toBe('youtube');
    expect(detectPlatformFromUrl('https://youtu.be/abc123XYZ')).toBe('youtube');
    expect(detectPlatformFromUrl('https://vm.tiktok.com/ZM8xyz/')).toBe('tiktok');
    expect(detectPlatformFromUrl('https://example.com/video.mp4')).toBeNull();
  });

  it('formats durations cleanly', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(42)).toBe('0:42');
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(3665)).toBe('1:01:05');
  });

  it('formats storage sizes in MB and GB', () => {
    expect(formatStorageSize(0)).toBe('0 MB');
    expect(formatStorageSize(12.5 * 1024 * 1024)).toBe('12.5 MB');
    expect(formatStorageSize(2.5 * 1024 * 1024 * 1024)).toBe('2.50 GB');
  });
});
