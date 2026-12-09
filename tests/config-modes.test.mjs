import assert from "node:assert/strict";
import test from "node:test";
import config from "../cloudflare.config.ts";

async function workerFor(mode) {
  const resolved = await config({ mode, isPreview: false });
  return resolved.worker;
}

test("Free mode provisions KV without an R2 binding", async () => {
  const worker = await workerFor("free");

  assert.equal(worker.name, "in-every-room-free");
  assert.equal(worker.env.DB.name, "in-every-room-free-db");
  assert.equal(worker.env.STORAGE_BACKEND.value, "kv");
  assert.equal(worker.env.MEDIA_KV.type, "kv");
  assert.equal("MEDIA_R2" in worker.env, false);
});

test("Roomier mode preserves the original R2 resources", async () => {
  const worker = await workerFor("roomier");

  assert.equal(worker.name, "in-every-room");
  assert.equal(worker.env.DB.name, "in-every-room-db");
  assert.equal(worker.env.STORAGE_BACKEND.value, "r2");
  assert.equal(worker.env.MEDIA_R2.type, "r2");
  assert.equal(worker.env.MEDIA_R2.name, "in-every-room-media");
  assert.equal("MEDIA_KV" in worker.env, false);
});

test("the backward-compatible default remains Roomier", async () => {
  const worker = await workerFor("production");

  assert.equal(worker.name, "in-every-room");
  assert.equal(worker.env.STORAGE_BACKEND.value, "r2");
  assert.equal(worker.env.MEDIA_R2.name, "in-every-room-media");
});
