import GithubSlugger from 'github-slugger';
import MarkdownIt from 'markdown-it';
import { parseNoteLink } from './note-links.js';

const markdown = new MarkdownIt({ html: false, linkify: true });
const shortNumber = /^[+\-−]?\d{1,4}(?:[.,]\d{1,3})? ?%?$/;

function canOpenLink(href) {
  return href?.startsWith('#') || /^https?:\/\//i.test(href ?? '');
}

markdown.core.ruler.push('notebook', ({ tokens, env }) => {
  const slugger = new GithubSlugger();
  for (const [index, token] of tokens.entries()) {
    if (token.type === 'heading_open') {
      const text = tokens[index + 1].children
        .filter(child => ['text', 'code_inline', 'image'].includes(child.type))
        .map(child => child.content)
        .join('');
      token.attrSet('id', `note-${slugger.slug(text || 'section')}`);
    }
    let linkTag;
    const children = token.children ?? [];
    for (const [childIndex, child] of children.entries()) {
      if (child.type === 'strong_open') {
        const value = children[childIndex + 1];
        if (value?.type === 'text' && shortNumber.test(value.content)
          && children[childIndex + 2]?.type === 'strong_close') {
          child.attrJoin('class', 'circled-number');
        }
      }
      if (child.type === 'link_open') {
        const href = child.attrGet('href') ?? '';
        if (parseNoteLink(href)) {
          child.attrSet('href', '#');
          child.attrSet('data-note-link', href);
          child.attrSet('title', env.noteLinkTitle ?? 'Show path in Files');
        }
        linkTag = canOpenLink(child.attrGet('href')) ? 'a' : 'span';
        child.tag = linkTag;
        if (linkTag === 'span') child.attrs = null;
      }
      if (child.type === 'link_close' && linkTag === 'span') child.tag = 'span';
    }
  }
});

markdown.renderer.rules.image = (tokens, index, options, env, renderer) =>
  markdown.utils.escapeHtml(renderer.renderInlineAsText(tokens[index].children, options, env));

markdown.renderer.rules.table_open = () =>
  '<div class="table-sheet" role="region" aria-label="Table" tabindex="0">\n<table>\n';
markdown.renderer.rules.table_close = () => '</table>\n</div>\n';
markdown.renderer.rules.th_open = (tokens, index, options, env, renderer) => {
  tokens[index].attrSet('scope', 'col');
  return renderer.renderToken(tokens, index, options);
};

export const renderMarkdown = (source, noteLinkTitle) => markdown.render(source, { noteLinkTitle });
