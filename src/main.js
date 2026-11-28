import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { renderMarkdown } from './markdown.js';
import { setupSelectionComment } from './selection-comment.js';

const host = connectHost();
const note = document.querySelector('#note');
const status = document.querySelector('#status');
const selectionComment = setupSelectionComment(note, host);
let source = null;

host.onReady(context => {
  applyHostReady(context, document.documentElement);
});

host.onFileOpen(file => {
  if (file.encoding !== 'text') {
    host.reportFileUnsupported();
    return;
  }

  source = file.content;
  selectionComment.setFile(file.path);
  note.innerHTML = renderMarkdown(source);
  note.hidden = false;
  status.hidden = true;
  window.scrollTo(0, 0);
});

host.onFileSnapshot(() => {
  if (source === null) throw new Error('No Markdown file has been received.');
  return { content: source, version: 'unchanged' };
});

note.addEventListener('click', event => {
  const href = event.target.closest('a[href]')?.getAttribute('href');
  if (!href) return;
  event.preventDefault();

  if (href.startsWith('#')) {
    let fragment;
    try { fragment = decodeURIComponent(href.slice(1)); } catch { return; }
    document.getElementById(`note-${fragment}`)?.scrollIntoView();
  } else {
    void host.openUrl(href).catch(console.error);
  }
});
