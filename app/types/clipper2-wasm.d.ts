// The package's own `types` entry points at a file it does not ship; the declarations live in dist/clipper2z.d.ts.
declare module "clipper2-wasm/dist/es/clipper2z" {
  import type { MainModule } from "clipper2-wasm/dist/clipper2z";
  const factory: () => Promise<MainModule>;
  export default factory;
}
