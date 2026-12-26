import { useSyncExternalStore } from "react";
import { read, subscribe } from "../services/store";

export function useCollection(name) {
  return useSyncExternalStore(subscribe, () => read(name, []));
}

export function useSettings() {
  return useSyncExternalStore(subscribe, () => read("settings", {}));
}
