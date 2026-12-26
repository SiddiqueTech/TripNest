// Tiny localStorage-backed store. It stands in for the backend/database for now.
// Every write notifies subscribers so React components re-render automatically.
const PREFIX = "tripnest:";
const cache = {};
const listeners = new Set();

const notify = () => listeners.forEach((listener) => listener());

export function read(key, fallback) {
  if (key in cache) return cache[key];
  try {
    const raw = localStorage.getItem(PREFIX + key);
    cache[key] = raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    cache[key] = fallback;
  }
  return cache[key];
}

export function write(key, value) {
  cache[key] = value;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (error) {
    console.error("Could not save to localStorage:", error);
  }
  notify();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clearAll() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch (error) {
    console.error(error);
  }
  Object.keys(cache).forEach((k) => delete cache[k]);
  notify();
}

// Keep several browser tabs in sync
window.addEventListener("storage", (event) => {
  if (event.key && event.key.startsWith(PREFIX)) {
    delete cache[event.key.slice(PREFIX.length)];
    notify();
  } else if (event.key === null) {
    Object.keys(cache).forEach((k) => delete cache[k]);
    notify();
  }
});
