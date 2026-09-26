export function isMovementShortcut(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)
      || event.target?.isContentEditable || event.repeat) return false;
  return ['w', 'a', 's', 'd', 'q', 'e'].includes(
    String(event.key || '').toLowerCase()
  );
}

export function createControlSessionId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
