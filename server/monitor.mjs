import { createStore } from "./store.mjs";
import { checkSource } from "./source-monitor.mjs";
const store = await createStore();
try {
  const sources = await store.read((s) =>
    s
      .all("study_sources")
      .filter(
        (v) =>
          !v.data.checked_at ||
          Date.parse(v.data.checked_at) < Date.now() - 86400000,
      )
      .slice(0, 3),
  );
  for (const s of sources) await checkSource(store, s.id);
} finally {
  await store.close();
}
