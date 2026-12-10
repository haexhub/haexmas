/**
 * The vault shows the extension in a frame with `sandbox="allow-scripts"` and without
 * `allow-same-origin`. Its origin is opaque, so merely reading `window.localStorage` or
 * `window.sessionStorage` throws a SecurityError. Libraries read them while their module loads
 * (Vue devtools through pinia and vue-router in development, colour mode, VueUse), and one throw
 * there stops the whole app from starting: the SDK never answers and the vault reports
 * "Die Erweiterung antwortet nicht".
 *
 * Where reading a storage throws, this puts a storage in memory in its place. It lives only as long
 * as the frame; persistent data belongs in the vault database anyway.
 *
 * The function is also sent to the browser as text (`nuxt.config.ts`), so it must use nothing outside
 * its own body.
 */
export function installMemoryStorage(target: Window): void {
  const make = (): Storage => {
    const items = new Map<string, string>();
    return {
      get length() {
        return items.size;
      },
      key: (index: number) => Array.from(items.keys())[index] ?? null,
      getItem: (key: string) => items.get(String(key)) ?? null,
      setItem: (key: string, value: string) => {
        items.set(String(key), String(value));
      },
      removeItem: (key: string) => {
        items.delete(String(key));
      },
      clear: () => items.clear(),
    };
  };
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try {
      void target[name];
    } catch {
      Object.defineProperty(target, name, { configurable: true, value: make() });
    }
  }
}
