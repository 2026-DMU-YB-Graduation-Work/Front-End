import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllTimers();
});

if (!globalThis.PointerEvent) {
  globalThis.PointerEvent = class PointerEvent extends MouseEvent {
    constructor(type, properties = {}) {
      super(type, properties);
      Object.defineProperty(this, 'pointerId', { value: properties.pointerId ?? 0 });
    }
  };
}
