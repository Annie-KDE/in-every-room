import assert from "node:assert/strict";
import test from "node:test";
import { parseSingleByteRange } from "../lib/http-range.ts";

test("parses a closed byte range", () => {
  assert.deepEqual(parseSingleByteRange("bytes=10-19", 100), {
    start: 10,
    end: 19,
    length: 10,
  });
});

test("clamps an open-ended range to the object", () => {
  assert.deepEqual(parseSingleByteRange("bytes=90-", 100), {
    start: 90,
    end: 99,
    length: 10,
  });
  assert.deepEqual(parseSingleByteRange("bytes=90-999", 100), {
    start: 90,
    end: 99,
    length: 10,
  });
});

test("parses suffix ranges", () => {
  assert.deepEqual(parseSingleByteRange("bytes=-12", 100), {
    start: 88,
    end: 99,
    length: 12,
  });
  assert.deepEqual(parseSingleByteRange("bytes=-500", 100), {
    start: 0,
    end: 99,
    length: 100,
  });
});

test("rejects malformed, unsatisfiable, and multiple ranges", () => {
  for (const value of [
    "items=0-1",
    "bytes=-0",
    "bytes=100-",
    "bytes=30-20",
    "bytes=0-1,4-5",
    "bytes=9007199254740992-",
  ]) {
    assert.equal(parseSingleByteRange(value, 100), null, value);
  }
});
