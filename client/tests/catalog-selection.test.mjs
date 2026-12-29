import assert from "node:assert/strict";
import test from "node:test";
import { catalogHandleHref, pickVariantForHandle, quotePriceForHandle } from "../lib/handles.ts";

const finish = "matte-black-premium";
const handle = {
  slug: "pryamaya",
  finish,
  defaultVariantId: "default",
  variants: [
    { id: "default", finish, sizeMm: 196, price: 294, currency: "RUB" },
    { id: "short", finish, sizeMm: 146, price: 263, currency: "RUB" },
  ],
};

test("the quoted 146 mm selection reaches the matching cart variant", () => {
  const href = catalogHandleHref(handle, 146);
  const { pathname, searchParams } = new URL(href, "https://example.com");
  assert.equal(pathname, "/handle/pryamaya");
  assert.equal(searchParams.get("finish"), finish);
  assert.equal(searchParams.get("size"), "146");
  const variant = pickVariantForHandle(handle, searchParams.get("finish"), Number(searchParams.get("size")));
  assert.equal(variant.id, "short");
  assert.equal(variant.price, 263);
  assert.equal(variant.price, quotePriceForHandle(handle, finish, 146).price);
});

test("clearing the length filter leaves the product default intact", () => {
  assert.equal(catalogHandleHref(handle, null), "/handle/pryamaya?finish=matte-black-premium");
  assert.equal(pickVariantForHandle(handle, finish).id, "default");
});

test("an unavailable size must not substitute a different SKU", () => {
  assert.equal(pickVariantForHandle(handle, finish, 296), undefined);
});
