import { makeIndex, type Index, type Row } from '@/domain/foods';

let loading: Promise<Index> | null = null;

/** The full food list, a megabyte and a half, so it loads only when someone adds food. It is part of the app and needs no internet. */
export const loadFoods = (): Promise<Index> =>
  (loading ??= import('../../assets/data/foods-all.json').then(
    (all) => makeIndex(all.default as unknown as Row[]),
    (e) => {
      loading = null;
      throw e;
    },
  ));
