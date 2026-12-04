import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePost, paragraphs, normaliseBody } from "./posts-rules.ts";

const ok = { title: "  How I met   Jesus ", body: "First.\n\n\n\nSecond line\nstill second." };

test("parsePost cleans a valid post", () => {
  const p = parsePost(ok);
  assert.equal(typeof p, "object");
  if (typeof p === "string") return;
  assert.equal(p.title, "How I met Jesus");
  assert.equal(p.body, "First.\n\nSecond line\nstill second.");
  assert.equal(p.language, "en");
  assert.equal(p.tag, null);
  assert.equal(p.anonymous, false);
});

test("parsePost reads language, tag, verse and anonymous", () => {
  const p = parsePost({ ...ok, language: "ml", tag: "answered_prayer", verse_text: "Be still", verse_ref: "Ps 46:10", anonymous: "on" });
  assert.ok(typeof p === "object");
  assert.equal(p.language, "ml");
  assert.equal(p.tag, "answered_prayer");
  assert.equal(p.verse_ref, "Ps 46:10");
  assert.equal(p.anonymous, true);
});

test("parsePost rejects bad input", () => {
  assert.equal(typeof parsePost({ ...ok, title: " " }), "string");
  assert.equal(typeof parsePost({ ...ok, body: "\n\n" }), "string");
  assert.equal(typeof parsePost({ ...ok, language: "fr" }), "string");
  assert.equal(typeof parsePost({ ...ok, tag: "toString" }), "string");
  assert.equal(typeof parsePost({ ...ok, title: "x".repeat(121) }), "string");
  assert.equal(typeof parsePost({ ...ok, verse_ref: "Jn 3:16" }), "string");
});

test("paragraphs split on blank lines only", () => {
  assert.deepEqual(paragraphs("a\nb\n\n\n c  \n\nd"), ["a\nb", " c", "d"]);
  assert.equal(normaliseBody("x\r\ny"), "x\ny");
});
