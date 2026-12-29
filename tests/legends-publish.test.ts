import assert from "node:assert/strict";
import { test } from "node:test";
import storiesData from "../src/data/json/stories.json";
import { loadLegends } from "../src/loaders";

const SAMPLES = ["school-broadcast", "red-umbrella", "counting-stairs", "last-car", "vanishing-alley", "laughing-mirror"];

test("見本データの怪談は公開しないが、データは残す", () => {
  const published = loadLegends().map((item) => item.slug);
  for (const slug of SAMPLES) {
    assert.ok(!published.includes(slug), slug);
    assert.ok(storiesData.some((item) => item.slug === slug), slug);
  }
});

test("公開中の怪談に仮の出典や仮画像がない", () => {
  assert.doesNotMatch(JSON.stringify(loadLegends()), /example\.com|placehold\.co/);
});
