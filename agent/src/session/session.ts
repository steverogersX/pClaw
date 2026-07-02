import type { Store, Session } from "./store";

export function create(
  store: Store,
  input: { parentID?: string; title?: string },
): Session {
  return store.createSession(input);
}
