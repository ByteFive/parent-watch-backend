import test from "node:test";
import assert from "node:assert/strict";
import { canViewLocation } from "./permissions.js";

const parent = (children = []) => ({ _id: "parent-1", role: "parent", children });
const child = (id = "child-1") => ({ _id: id, role: "child" });

test("a user can view their own location", () => {
  assert.equal(canViewLocation(child(), child()), true);
});

test("a parent can view only a linked child", () => {
  assert.equal(canViewLocation(parent(["child-1"]), child("child-1")), true);
  assert.equal(canViewLocation(parent(["child-1"]), child("child-2")), false);
});

test("a child cannot view another user's location", () => {
  assert.equal(canViewLocation(child("child-1"), child("child-2")), false);
});
