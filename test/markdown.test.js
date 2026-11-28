import assert from 'node:assert/strict';
import test from 'node:test';
import { renderMarkdown } from '../src/markdown.js';
import { parseNoteLink, resolveNotePath } from '../src/note-links.js';

test('standard Markdown and duplicate heading anchors render in the reading view', () => {
  const html = renderMarkdown('# 阅读 Notes\n\n## Methods\n\n## Methods\n\n[Jump](#methods-1)\n\n> **Key.**');
  assert.match(html, /<h1 id="note-阅读-notes">/);
  assert.match(html, /<h2 id="note-methods-1">/);
  assert.match(html, /<a href="#methods-1">Jump<\/a>/);
  assert.match(html, /<blockquote>\s*<p><strong>Key\.<\/strong>/);
});

test('unsupported file and image links do not trigger browser requests', () => {
  const html = renderMarkdown('[**Sibling**](other.txt) [Paper](https://example.org) ![Sketch](drawing.png)\n\n<script>alert(1)</script>');
  assert.match(html, /<span><strong>Sibling<\/strong><\/span>/);
  assert.match(html, /<a href="https:\/\/example.org">Paper<\/a>/);
  assert.match(html, /Sketch/);
  assert.doesNotMatch(html, /<img|<script|href="other\.txt"/);
});

test('relative Markdown links use project paths and preserve encoded chapter targets', () => {
  const href = '../papers/%E7%AC%94%E8%AE%B0%20A.md#%E6%96%B9%E6%B3%95';
  assert.match(renderMarkdown(`[Paper](${href})`), /href="#" data-note-link="\.\.\/papers\/%E7%AC%94/);
  const { segments, fragment } = parseNoteLink(href);
  assert.equal(resolveNotePath('research/notes/Topic.md', segments), 'research/papers/笔记 A.md');
  assert.equal(fragment, '方法');
  assert.equal(resolveNotePath('Topic.md', segments), null);
  assert.equal(parseNoteLink('https://example.org/paper.md'), null);
  assert.equal(parseNoteLink('papers%2Fsecret.md'), null);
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
