import type { Kind, Rec } from '@/domain/records';

export type Op = { put: Rec } | { remove: { kind: Kind; id: string } } | { clear: true };

/**
 * Where everything the user enters is kept. One `write` either happens completely or not at all, and writes
 * happen in the order they were asked for.
 */
export type Store = {
  all(kind?: Kind): Promise<Rec[]>;
  get(kind: Kind, id: string): Promise<Rec | undefined>;
  write(ops: Op[]): Promise<void>;
  close(): Promise<void>;
};
