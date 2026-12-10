import { describe, expect, it } from "vitest";
import { installMemoryStorage } from "./memoryStorage";

/** A window whose storages throw like in a frame without allow-same-origin. */
function sandboxedWindow(): Window {
  const target = {} as Window;
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(target, name, {
      configurable: true,
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  }
  return target;
}

describe("installMemoryStorage", () => {
  it("makes reading the storages safe where they throw", () => {
    const target = sandboxedWindow();
    expect(() => target.localStorage).toThrow("insecure");
    installMemoryStorage(target);
    expect(typeof target.localStorage).toBe("object");
    expect(typeof target.sessionStorage).toBe("object");
  });

  it("stores, reads, lists and removes values in memory", () => {
    const target = sandboxedWindow();
    installMemoryStorage(target);
    const storage = target.localStorage;
    expect(storage.getItem("a")).toBeNull();
    storage.setItem("a", "1");
    storage.setItem("b", 2 as unknown as string);
    expect(storage.getItem("a")).toBe("1");
    expect(storage.getItem("b")).toBe("2");
    expect(storage.length).toBe(2);
    expect(storage.key(1)).toBe("b");
    storage.removeItem("a");
    expect(storage.getItem("a")).toBeNull();
    storage.clear();
    expect(storage.length).toBe(0);
  });

  it("keeps local and session storage apart", () => {
    const target = sandboxedWindow();
    installMemoryStorage(target);
    target.localStorage.setItem("k", "local");
    expect(target.sessionStorage.getItem("k")).toBeNull();
  });

  it("leaves a working storage alone", () => {
    const real = { getItem: () => "real" } as unknown as Storage;
    const target = { localStorage: real, sessionStorage: real } as unknown as Window;
    installMemoryStorage(target);
    expect(target.localStorage).toBe(real);
    expect(target.sessionStorage).toBe(real);
  });

  it("works as text, because that is how the page receives it", () => {
    const target = sandboxedWindow();
    new Function("window", `(${installMemoryStorage.toString()})(window)`)(target);
    target.localStorage.setItem("x", "y");
    expect(target.localStorage.getItem("x")).toBe("y");
  });
});
