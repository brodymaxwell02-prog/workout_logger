/** Every kind of thing the app saves. Add new kinds here. */
export const KINDS = ['settings'] as const;
export type Kind = (typeof KINDS)[number];

/** One saved record. `data` must be plain JSON. */
export type Rec = { kind: Kind; id: string; updatedAt: number; data: unknown };
