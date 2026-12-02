import test from "node:test";
import assert from "node:assert/strict";
import { isValidCoordinate } from "./locationValidation.js";

test("accepts valid coordinates including geographic boundaries", () => {
  assert.equal(isValidCoordinate({ lat: 0, lng: 0 }), true);
  assert.equal(isValidCoordinate({ lat: -90, lng: -180, accuracy: 0 }), true);
  assert.equal(isValidCoordinate({ lat: 90, lng: 180, accuracy: 25.5 }), true);
});

test("rejects missing, non-numeric and out-of-range coordinates", () => {
  assert.equal(isValidCoordinate(null), false);
  assert.equal(isValidCoordinate({ lat: "1", lng: 2 }), false);
  assert.equal(isValidCoordinate({ lat: -90.01, lng: 0 }), false);
  assert.equal(isValidCoordinate({ lat: 0, lng: 180.01 }), false);
  assert.equal(isValidCoordinate({ lat: Number.NaN, lng: 0 }), false);
});

test("rejects invalid accuracy but accepts absent accuracy", () => {
  assert.equal(isValidCoordinate({ lat: 1, lng: 2 }), true);
  assert.equal(isValidCoordinate({ lat: 1, lng: 2, accuracy: null }), true);
  assert.equal(isValidCoordinate({ lat: 1, lng: 2, accuracy: -1 }), false);
  assert.equal(isValidCoordinate({ lat: 1, lng: 2, accuracy: Infinity }), false);
});
