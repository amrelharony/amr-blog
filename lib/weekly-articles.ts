// Tab-scoped, public weekly rankings. Share one in-flight read between article
// transitions and React's development effect replays. Never retain errors.
export type WeeklyItem = { id: string; title: string; slug: string; recent_views: number };

export function weeklyReader(load: () => Promise<WeeklyItem[]>) {
  let pending: Promise<WeeklyItem[]> | undefined;
  let cached: { items: WeeklyItem[]; expires: number } | undefined;
  return (): Promise<WeeklyItem[]> => {
    if (cached && cached.expires > Date.now()) return Promise.resolve(cached.items);
    pending ??= load()
      .then(items => {
        cached = { items, expires: Date.now() + 5 * 60_000 };
        return items;
      })
      .finally(() => { pending = undefined; });
    return pending;
  };
}
