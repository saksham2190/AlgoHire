import assert from "node:assert/strict";
import { test } from "node:test";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { MemoryRouter } from "react-router-dom";

import { PublicLayout } from "../src/layouts/PublicLayout";

import { NotFoundPage } from "../src/pages/errors/NotFoundPage";

test("Public navigation provides platform and workflow links", () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PublicLayout)));

  assert.match(html, /href="\/#platform"/);
  assert.match(html, /href="\/#workflow"/);
  assert.match(html, /href="\/status"/);
});

test("Not found page provides a homepage link", () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(NotFoundPage)));

  assert.match(html, /Page not found/);
  assert.match(html, /href="\/"/);
});
