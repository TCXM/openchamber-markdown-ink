import assert from 'node:assert/strict';
import test from 'node:test';
import { formatCitation } from '../src/selection-comment.js';

test('the citation contains the file and the quoted selection', () => {
  assert.equal(
    formatCitation('/notes/task structure.md', ' First claim.\r\n\nSecond claim. '),
    'File: "/notes/task structure.md"\n\n> First claim.\n> \n> Second claim.',
  );
});
