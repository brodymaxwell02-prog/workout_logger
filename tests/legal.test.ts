import { describe, expect, it } from 'vitest';
import { pages } from '@/content/legal';

const text = (native: boolean) => JSON.stringify(pages(native));

describe('legal pages', () => {
  it('have the same addresses in both versions', () => {
    expect(pages(true).map((p) => p.slug)).toEqual(pages(false).map((p) => p.slug));
  });
  it('never talk about the website in the iPhone app', () => {
    expect(text(true)).not.toMatch(/browser|website|github|cookie|licenses\.txt/i);
  });
  it('say what only the iPhone app does', () => {
    expect(text(true)).toMatch(/iCloud Backup/);
    expect(text(true)).toMatch(/Rest alerts/);
    expect(text(true)).toMatch(/camera/);
    expect(text(false)).not.toMatch(/iCloud|Rest alerts/);
  });
  it('still say where the website comes from', () => {
    expect(text(false)).toMatch(/GitHub/);
    expect(text(false)).toMatch(/licenses\.txt/);
  });
});
