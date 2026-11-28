import assert from 'node:assert/strict';
import test from 'node:test';
import { renderMarkdown } from '../src/markdown.js';

test('standard Markdown and duplicate heading anchors render in the reading view', () => {
  const html = renderMarkdown('# 阅读 Notes\n\n## Methods\n\n## Methods\n\n[Jump](#methods-1)\n\n> **Key.**');
  assert.match(html, /<h1 id="note-阅读-notes">/);
  assert.match(html, /<h2 id="note-methods-1">/);
  assert.match(html, /<a href="#methods-1">Jump<\/a>/);
  assert.match(html, /<blockquote>\s*<p><strong>Key\.<\/strong>/);
});

test('unsupported file and image links do not trigger browser requests', () => {
  const html = renderMarkdown('[**Sibling**](other.md) [Paper](https://example.org) ![Sketch](drawing.png)\n\n<script>alert(1)</script>');
  assert.match(html, /<span><strong>Sibling<\/strong><\/span>/);
  assert.match(html, /<a href="https:\/\/example.org">Paper<\/a>/);
  assert.match(html, /Sketch/);
  assert.doesNotMatch(html, /<img|<script|href="other\.md"/);
});

test('framed tables preserve column headers and Markdown alignment', () => {
  const html = renderMarkdown('| Method | Score |\n| --- | ---: |\n| RDD | 74.9% |');
  assert.match(html, /<div class="table-sheet" role="region" aria-label="Table" tabindex="0">\s*<table>/);
  assert.match(html, /<th scope="col">Method<\/th>/);
  assert.match(html, /<th style="text-align:right" scope="col">Score<\/th>/);
  assert.match(html, /<td style="text-align:right">74\.9%<\/td>/);
  assert.match(html, /<\/table>\s*<\/div>/);
});

test('only standalone bold numbers get a circle', () => {
  const html = renderMarkdown('**100%** versus **0%**, then **74.9%**. **57.3% / 54.3% / 57.6%**. **Table 1**. 42%.');
  assert.deepEqual([...html.matchAll(/<strong class="circled-number">([^<]+)<\/strong>/g)].map(match => match[1]),
    ['100%', '0%', '74.9%']);
  assert.match(html, /<strong>57\.3% \/ 54\.3% \/ 57\.6%<\/strong>/);
  assert.match(html, /<strong>Table 1<\/strong>/);
});
