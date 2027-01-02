import assert from "node:assert/strict";
import { test } from "node:test";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Button } from "../src/components/ui/Button";

test("Button renders with the primary variant by default", () => {
  const html = renderToStaticMarkup(
    createElement(Button, {
      children: "Continue",
    }),
  );

  assert.match(html, /button--primary/);
  assert.match(html, /type="button"/);
  assert.match(html, /Continue/);
});

test("Button supports the secondary variant", () => {
  const html = renderToStaticMarkup(
    createElement(Button, {
      variant: "secondary",
      children: "Cancel",
    }),
  );

  assert.match(html, /button--secondary/);
});

test("Button respects disabled state", () => {
  const html = renderToStaticMarkup(
    createElement(Button, {
      disabled: true,
      children: "Processing",
    }),
  );

  assert.match(html, /disabled/);
});

test("Button supports submit type", () => {
  const html = renderToStaticMarkup(
    createElement(Button, {
      type: "submit",
      children: "Submit",
    }),
  );

  assert.match(html, /type="submit"/);
});
