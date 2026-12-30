export function clearSyncedPlanner(store, id, cloud) {
  const key = "dearher.2027." + id;
  const prefix = "dearher:cards:2027:" + id + ":";
  const raw = store.getItem(key);
  if (!cloud || !raw || raw !== JSON.stringify(cloud)) return false;
  const keys = [key, key + ".base"];
  for (let i = 1; i <= 12; i++) {
    for (const art of [false, true]) {
      const k = prefix + (art ? "art:" : "") + i;
      const value = store.getItem(k);
      if (store.getItem(k + ":dirty") !== null ||
          (value !== null && value !== cloud[(art ? "cardArt" : "card") + i])) return false;
      keys.push(k);
    }
  }
  for (const k of keys) store.removeItem(k);
  return true;
}
