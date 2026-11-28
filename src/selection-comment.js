const quoteLimit = 8000;

export function formatCitation(path, selection) {
  const quote = selection.trim();
  const excerpt = quote.length > quoteLimit ? `${quote.slice(0, quoteLimit)}…` : quote;
  const quotedLines = excerpt.split(/\r?\n/).map(line => `> ${line}`).join('\n');
  return `File: ${JSON.stringify(path.slice(-1000))}\n\n${quotedLines}`;
}

export function setupSelectionComment(note, host) {
  const button = document.querySelector('#cite-selection');
  let filePath = '';
  let selectedText = '';
  let pending = false;
  let selectingPointer = null;
  let selectionTimer;

  function hideButton() {
    button.hidden = true;
    selectedText = '';
  }

  function updateSelection() {
    const selection = window.getSelection();
    if (!filePath || !selection?.rangeCount || selection.isCollapsed
      || !note.contains(selection.anchorNode) || !note.contains(selection.focusNode)) {
      hideButton();
      return;
    }
    const text = selection.toString().trim();
    const rect = Array.from(selection.getRangeAt(0).getClientRects()).findLast(rect => rect.width > 0 && rect.height > 0);
    if (!text || !rect || rect.bottom < 0 || rect.top > window.innerHeight) {
      hideButton();
      return;
    }

    selectedText = text;
    button.hidden = false;
    const { offsetWidth: width, offsetHeight: height } = button;
    const left = rect.right - width;
    const top = rect.top >= height + 14 ? rect.top - height - 6 : rect.bottom + 6;
    button.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
    button.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
  }

  function scheduleSelection() {
    clearTimeout(selectionTimer);
    if (selectingPointer !== null) return;
    // Native touch handles may change the selection without dispatching pointer events.
    const delay = window.matchMedia('(any-pointer: coarse)').matches ? 220 : 0;
    selectionTimer = setTimeout(updateSelection, delay);
  }

  document.addEventListener('pointerdown', event => {
    if (event.button !== 0 || button.contains(event.target) || selectingPointer !== null) return;
    selectingPointer = event.pointerId;
    clearTimeout(selectionTimer);
    hideButton();
  });
  window.addEventListener('pointerup', event => {
    if (selectingPointer !== event.pointerId) return;
    selectingPointer = null;
    scheduleSelection();
  });
  window.addEventListener('pointercancel', event => {
    if (selectingPointer !== event.pointerId) return;
    selectingPointer = null;
    hideButton();
  });
  window.addEventListener('blur', () => {
    selectingPointer = null;
    clearTimeout(selectionTimer);
    hideButton();
  });
  document.addEventListener('selectionchange', () => {
    hideButton();
    scheduleSelection();
  });
  window.addEventListener('scroll', scheduleSelection, { passive: true });
  window.addEventListener('resize', scheduleSelection);
  button.addEventListener('mousedown', event => event.preventDefault());
  button.addEventListener('click', async () => {
    if (pending || !selectedText) return;
    const path = filePath;
    const text = selectedText;
    pending = true;
    button.disabled = true;
    try {
      await host.compose({ mode: 'append', text: formatCitation(path, text) });
      if (filePath === path && selectedText === text) {
        window.getSelection()?.removeAllRanges();
        hideButton();
      }
    } catch {
      void host.toast({ kind: 'error', message: 'Could not cite this selection. Open a chat and try again.' }).catch(console.error);
    } finally {
      pending = false;
      button.disabled = false;
    }
  });

  return {
    setFile(path) {
      filePath = path;
      selectingPointer = null;
      clearTimeout(selectionTimer);
      hideButton();
    },
  };
}
