import test from "node:test";
import assert from "node:assert/strict";
import { cloudinaryUrl, deliveryMode } from "../src/lib/image-delivery";

const base = "https://res.cloudinary.com/dgl4jmgvo/image/upload/";
const legend = `${base}f_auto,q_auto/legends/saru-yume/a.png`;

test("怪談の画像だけを Cloudinary 変換にする", () => {
  assert.equal(deliveryMode(legend), "cloudinary");
  assert.equal(deliveryMode(`${base}f_auto,q_auto/spots/x/a.jpg`), "vercel");
  assert.equal(deliveryMode("/logo.png"), "vercel");
});

test("要求された幅を決めた幅に丸める", () => {
  const url = (w: number) => `${base}c_limit,f_auto,q_auto,w_${w}/legends/saru-yume/a.png`;
  assert.equal(cloudinaryUrl(legend, 48), url(160));
  assert.equal(cloudinaryUrl(legend, 640), url(640));
  assert.equal(cloudinaryUrl(legend, 750), url(1280));
  assert.equal(cloudinaryUrl(legend, 1920), url(1280));
  assert.equal(cloudinaryUrl(legend, 1920, [960]), url(960));
});
