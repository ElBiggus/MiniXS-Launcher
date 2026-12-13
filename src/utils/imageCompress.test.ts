import test from "node:test";
import assert from "node:assert/strict";

import { compressFeedbackScreenshot } from "./imageCompress.ts";

test("screenshot compression limits height without upscaling and reduces it further when needed", async (t) => {
  const originalImage = Object.getOwnPropertyDescriptor(globalThis, "Image");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  let sourceWidth = 0;
  let sourceHeight = 0;
  let oversizedAboveHeight = Infinity;
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ clearRect() {}, drawImage() {} }),
    toDataURL(mime: string) {
      const base64 = this.height > oversizedAboveHeight ? "A".repeat(4 * 85334) : "AAAA";
      return `data:${mime};base64,${base64}`;
    },
  };
  class FakeImage {
    naturalWidth = sourceWidth;
    naturalHeight = sourceHeight;
    onload: (() => void) | null = null;
    set src(_url: string) {
      queueMicrotask(() => this.onload?.());
    }
  }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: FakeImage });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(URL, "revokeObjectURL", () => {});

  try {
    for (const [width, height, expectedWidth, expectedHeight] of [
      [1920, 1080, 1280, 720],
      [1000, 2000, 360, 720],
      [4000, 600, 4000, 600],
      [320, 240, 320, 240],
    ]) {
      sourceWidth = width;
      sourceHeight = height;
      const result = await compressFeedbackScreenshot(new Blob(["image"], { type: "image/png" }));
      assert.deepEqual([result.width, result.height], [expectedWidth, expectedHeight]);
    }

    sourceWidth = 1920;
    sourceHeight = 1080;
    oversizedAboveHeight = 576;
    const result = await compressFeedbackScreenshot(new Blob(["image"], { type: "image/png" }));
    assert.deepEqual([result.width, result.height], [1024, 576]);
  } finally {
    if (originalImage) Object.defineProperty(globalThis, "Image", originalImage);
    else Reflect.deleteProperty(globalThis, "Image");
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
