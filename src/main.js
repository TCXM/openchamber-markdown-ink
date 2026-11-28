import { connectHost, GUEST_TOAST_MAX } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { renderMarkdown } from './markdown.js';
import { parseNoteLink, resolveNotePath } from './note-links.js';
import { setupSelectionComment } from './selection-comment.js';

const host = connectHost();
const note = document.querySelector('#note');
const status = document.querySelector('#status');
const selectionComment = setupSelectionComment(note, host);
let source = null;
let filePath = '';

host.onReady(context => {
  applyHostReady(context, document.documentElement);
});

host.onFileOpen(file => {
  if (file.encoding !== 'text') {
    host.reportFileUnsupported();
    return;
  }

  source = file.content;
  filePath = file.path;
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
  const link = event.target.closest('a[href]');
  const href = link?.getAttribute('href');
  if (!href) return;
  event.preventDefault();

  if (link.dataset.noteLink) {
    const { segments, fragment } = parseNoteLink(link.dataset.noteLink);
    const path = resolveNotePath(filePath, segments);
    if (path === filePath) {
      if (fragment) document.getElementById(`note-${fragment}`)?.scrollIntoView();
      else window.scrollTo(0, 0);
      return;
    }

    // The SDK can show the Files surface but cannot select a file in it.
    const message = `Open in Files: ${path}${fragment ? ` · #${fragment}` : ''}`;
    void host.toast(path
      ? { kind: 'info', message: message.slice(0, GUEST_TOAST_MAX), copy: { text: path } }
      : { kind: 'error', message: 'This Markdown link points outside the project.' }).catch(console.error);
    return;
  }

  if (href.startsWith('#')) {
    let fragment;
    try { fragment = decodeURIComponent(href.slice(1)); } catch { return; }
    document.getElementById(`note-${fragment}`)?.scrollIntoView();
  } else {
    void host.openUrl(href).catch(console.error);
  }
});
