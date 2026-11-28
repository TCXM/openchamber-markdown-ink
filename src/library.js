import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { renderMarkdown } from './markdown.js';
import { parseNoteLink, resolveNotePath } from './note-links.js';
import { setupSelectionComment } from './selection-comment.js';

const host = connectHost();
const toggle = document.querySelector('#library-enabled');
const settings = document.querySelector('#library-settings');
const shell = document.querySelector('.library-shell');
const treeToggle = document.querySelector('#library-tree-toggle');
const browser = document.querySelector('#library-browser');
const rootLabel = document.querySelector('#library-root');
const location = document.querySelector('#library-location');
const status = document.querySelector('#library-status');
const list = document.querySelector('#library-list');
const choose = document.querySelector('#library-choose');
const changeFolder = document.querySelector('#library-change-folder');
const toolbar = document.querySelector('#library-note-toolbar');
const back = document.querySelector('#library-back');
const note = document.querySelector('#note');
const citation = setupSelectionComment(note, host);

const enabledKey = 'library-enabled';
const folderKey = 'library-folder';
const markdownFile = /\.m(?:d|arkdown)$/i;
const narrow = matchMedia('(max-width: 38rem)');
const chevronIcon = '<svg class="library-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>';
const folderIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4h5l1.5 2h6.5v7h-13z"/></svg>';
const fileIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5h6l4 4V14H3zM9 1.5V6h4"/></svg>';
let project = null;
let enabled = false;
let preferencesLoaded = false;
let revision = 0;
let treeRevision = 0;
let root = null;
let candidate = '.';
let choosing = false;
let treeOpen = true;
let currentNote = '';
const history = [];
const rows = new Map();
const folders = new Map();

function isSafeName(name) {
  return name && name !== '.' && name !== '..' && !/[/\\:\x00-\x1f\x7f]/.test(name);
}

function inLibrary(path) {
  return root !== null && (root === '.' || path.startsWith(`${root}/`));
}

function joinPath(parent, name) {
  return parent === '.' ? name : `${parent}/${name}`;
}

function setTreeOpen(open) {
  treeOpen = open;
  shell.classList.toggle('tree-collapsed', !open);
  treeToggle.setAttribute('aria-expanded', String(open && enabled && Boolean(project)));
  browser.hidden = !open || !enabled || !project;
}

function selectRow(path, previous) {
  rows.get(previous)?.removeAttribute('aria-current');
  rows.get(path)?.setAttribute('aria-current', 'true');
}

function clearNote() {
  selectRow('', currentNote);
  currentNote = '';
  citation.setFile('');
  note.replaceChildren();
  note.hidden = true;
  toolbar.hidden = true;
}

function errorMessage(error) {
  return error.code === 'NOT_GRANTED'
    ? 'Approve the files permission in OpenChamber Settings → Extensions and try again.'
    : `Could not open this item: ${error.message}`;
}

function treeMessage(group, message) {
  const item = document.createElement('li');
  item.className = 'library-tree-message';
  item.textContent = message;
  group.replaceChildren(item);
}

function addRow(group, name, path, isFolder) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.className = 'library-row';
  button.type = 'button';
  button.innerHTML = chevronIcon + (isFolder ? folderIcon : fileIcon);
  const label = document.createElement('span');
  label.textContent = isFolder ? name : name.replace(markdownFile, '');
  button.title = name;
  button.append(label);
  item.append(button);
  group.append(item);
  rows.set(path, button);

  if (!isFolder) {
    button.addEventListener('click', () => void openNote(path));
    return;
  }
  const children = document.createElement('ul');
  children.hidden = true;
  item.append(children);
  button.setAttribute('aria-expanded', 'false');
  folders.set(path, { button, group: children, load: null });
  button.addEventListener('click', () => {
    if (choosing) {
      selectRow(path, candidate);
      candidate = path;
      rootLabel.textContent = path;
    }
    if (children.hidden) void expand(path);
    else {
      children.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    }
  });
}

async function populate(path, group) {
  const request = treeRevision;
  treeMessage(group, 'Loading…');
  try {
    const { entries } = await host.listDir(path);
    if (request !== treeRevision) return false;
    const visible = entries.filter(({ name, kind }) => isSafeName(name)
      && !(path === '.' && name === '~')
      && (kind === 'directory' || (!choosing && kind === 'file' && markdownFile.test(name))));
    visible.sort((first, second) => Number(second.kind === 'directory') - Number(first.kind === 'directory'));
    group.replaceChildren();
    for (const { name, kind } of visible) addRow(group, name, joinPath(path, name), kind === 'directory');
    if (!visible.length) treeMessage(group, choosing ? 'No subfolders.' : 'No Markdown documents.');
    return true;
  } catch (error) {
    if (request === treeRevision) treeMessage(group, errorMessage(error));
    return false;
  }
}

async function expand(path) {
  const folder = folders.get(path);
  if (!folder) return;
  folder.group.hidden = false;
  folder.button.setAttribute('aria-expanded', 'true');
  folder.load ??= populate(path, folder.group);
  if (!await folder.load) folder.load = null;
}

async function revealNote(path, request) {
  const base = root === '.' ? '' : `${root}/`;
  const parts = path.slice(base.length).split('/').slice(0, -1);
  let parent = root;
  for (const part of parts) {
    if (request !== revision) return;
    parent = joinPath(parent, part);
    await expand(parent);
  }
  if (request === revision) selectRow(path);
}

function showTree(pickFolder) {
  ++revision;
  ++treeRevision;
  clearNote();
  history.length = 0;
  rows.clear();
  folders.clear();
  choosing = pickFolder;
  candidate = '.';
  rootLabel.textContent = pickFolder || root === '.' ? 'Project root' : root;
  choose.hidden = !pickFolder;
  changeFolder.hidden = pickFolder || !enabled || !project;
  status.textContent = pickFolder
    ? 'Expand a folder in the document tree, then choose “Use folder”.'
    : 'Select a Markdown document from the tree.';
  setTreeOpen(true);
  void populate(pickFolder ? '.' : root, list);
}

function goToHeading(fragment) {
  status.textContent = '';
  if (!fragment) {
    note.scrollIntoView();
    return;
  }
  const heading = document.getElementById(`note-${fragment}`);
  if (heading) heading.scrollIntoView();
  else status.textContent = `Heading not found: #${fragment}`;
}

async function openNote(path, fragment = '', goingBack = false) {
  if (!enabled || choosing || !inLibrary(path)) {
    status.textContent = 'This link points outside the selected notebook folder.';
    return;
  }
  const request = ++revision;
  status.textContent = 'Opening note…';
  try {
    const { content } = await host.readFile(path);
    if (request !== revision) return;
    if (goingBack) history.pop();
    else if (currentNote && currentNote !== path) history.push(currentNote);
    selectRow(path, currentNote);
    currentNote = path;
    citation.setFile(path);
    note.innerHTML = renderMarkdown(content, 'Open linked note');
    note.hidden = false;
    toolbar.hidden = false;
    back.hidden = history.length === 0;
    back.disabled = false;
    location.textContent = root === '.' ? path : path.slice(root.length + 1);
    if (narrow.matches) setTreeOpen(false);
    goToHeading(fragment);
    void revealNote(path, request);
  } catch (error) {
    if (request === revision) {
      status.textContent = errorMessage(error);
      back.disabled = false;
    }
  }
}

async function refreshLibrary() {
  const request = ++revision;
  ++treeRevision;
  root = null;
  history.length = 0;
  clearNote();
  rows.clear();
  folders.clear();
  list.replaceChildren();
  changeFolder.hidden = true;
  choose.hidden = true;
  browser.hidden = true;
  treeToggle.disabled = !enabled || !project;
  if (!enabled || !project) {
    setTreeOpen(true);
    status.textContent = enabled ? 'Open a project to choose its notebook folder.' : 'The notebook library is off. Turn it on in Library settings.';
    return;
  }

  status.textContent = 'Loading notebook folder…';
  let saved;
  try {
    saved = await host.storage.get(folderKey);
  } catch (error) {
    if (request === revision) status.textContent = errorMessage(error);
    return;
  }
  if (request !== revision) return;
  if (saved?.project === project && typeof saved.path === 'string'
    && (saved.path === '.' || (!saved.path.startsWith('~/') && saved.path !== '~'
      && saved.path.split('/').every(isSafeName)))) root = saved.path;
  showTree(root === null);
}

host.onReady(context => applyHostReady(context, document.documentElement));
host.onDirectory(next => {
  if (project === next) return;
  project = next;
  if (preferencesLoaded) void refreshLibrary();
});

host.storage.get(enabledKey).then(value => {
  enabled = value === true;
  preferencesLoaded = true;
  toggle.checked = enabled;
  toggle.disabled = false;
  return refreshLibrary();
}).catch(error => { status.textContent = errorMessage(error); });

toggle.addEventListener('change', async () => {
  enabled = toggle.checked;
  toggle.disabled = true;
  settings.open = false;
  if (!enabled) void refreshLibrary();
  try {
    await host.storage.set(enabledKey, enabled);
    await refreshLibrary();
  } catch (error) {
    enabled = false;
    toggle.checked = false;
    await refreshLibrary();
    status.textContent = errorMessage(error);
  } finally {
    toggle.disabled = false;
  }
});

treeToggle.addEventListener('click', () => setTreeOpen(!treeOpen));
changeFolder.addEventListener('click', () => {
  settings.open = false;
  showTree(true);
});
document.addEventListener('click', event => {
  if (!settings.contains(event.target)) settings.open = false;
});

choose.addEventListener('click', async () => {
  const selection = { project, path: candidate };
  const request = revision;
  choose.disabled = true;
  list.inert = true;
  try {
    await host.storage.set(folderKey, selection);
    if (request !== revision) return;
    root = selection.path;
    showTree(false);
  } catch (error) {
    if (request === revision) status.textContent = errorMessage(error);
  } finally {
    choose.disabled = false;
    list.inert = false;
  }
});

back.addEventListener('click', () => {
  const previous = history.at(-1);
  if (!previous) return;
  back.disabled = true;
  void openNote(previous, '', true);
});

note.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link) return;
  event.preventDefault();
  const href = link.getAttribute('href');
  if (link.dataset.noteLink) {
    const { segments, fragment } = parseNoteLink(link.dataset.noteLink);
    const path = resolveNotePath(currentNote, segments);
    if (path === currentNote) goToHeading(fragment);
    else if (path) void openNote(path, fragment);
    else status.textContent = 'This link points outside the project.';
  } else if (href.startsWith('#')) {
    try { goToHeading(decodeURIComponent(href.slice(1))); } catch { /* Invalid anchor. */ }
  } else {
    void host.openUrl(href).catch(error => { status.textContent = errorMessage(error); });
  }
});
