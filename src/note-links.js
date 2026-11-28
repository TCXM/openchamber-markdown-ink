export function parseNoteLink(href) {
  const hash = href.indexOf('#');
  const path = hash < 0 ? href : href.slice(0, hash);
  if (!path || /^[\/~]|[:?]/.test(path)) return null;

  try {
    const segments = path.split('/').map(decodeURIComponent);
    if (segments.some(segment => !segment || /[/\\:\x00-\x1f\x7f]/.test(segment))
      || !/\.m(?:d|arkdown)$/i.test(segments.at(-1))) return null;
    return { segments, fragment: hash < 0 ? '' : decodeURIComponent(href.slice(hash + 1)) };
  } catch {
    return null;
  }
}

export function resolveNotePath(fromPath, segments) {
  if (!fromPath || /^[\/~]|[\\:]/.test(fromPath)) return null;
  const target = fromPath.split('/');
  target.pop();
  for (const segment of segments) {
    if (segment === '..') {
      if (!target.length) return null;
      target.pop();
    } else if (segment !== '.') {
      target.push(segment);
    }
  }
  const path = target.join('/');
  return path.startsWith('~') ? null : path;
}
