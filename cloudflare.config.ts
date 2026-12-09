import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig(({ mode }) => {
  const freeEdition = mode === "free";

  return {
    worker: defineWorker({
      name: freeEdition ? "in-every-room-free" : "in-every-room",
      entrypoint: "vinext/server/fetch-handler",
      compatibilityDate: "2026-12-08",
      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
      },
      env: {
        ASSETS: bindings.assets(),
        DB: bindings.d1({
          name: freeEdition ? "in-every-room-free-db" : "in-every-room-db",
        }),
        STORAGE_BACKEND: bindings.text(freeEdition ? "kv" : "r2"),
        ...(freeEdition
          ? { MEDIA_KV: bindings.kv() }
          : { MEDIA_R2: bindings.r2({ name: "in-every-room-media" }) }),
        LIBRARY_PASSWORD: bindings.secret(),
        SESSION_SECRET: bindings.secret(),
      },
    }),
  };
});
