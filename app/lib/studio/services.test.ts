import { describe, expect, it } from "vitest";
import { createTestStorage } from "~~/tests/helpers/testDb";
import { createServices, startServices } from "./services";

describe("startServices", () => {
  it("loads the catalog and seeds the bundled materials and colors once", async () => {
    const storage = await createTestStorage();
    const first = createServices(storage);
    await startServices(first);
    expect(Object.keys(first.store.doc.materials).length).toBeGreaterThan(0);
    const count = Object.keys(first.store.doc.colors).length;

    // A second start of the same database, like opening the extension again, adds nothing.
    const second = createServices(storage);
    await startServices(second);
    expect(Object.keys(second.store.doc.colors)).toHaveLength(count);
    expect(await second.history.list("catalog")).toHaveLength(1); // only the first start seeded
  });
});
