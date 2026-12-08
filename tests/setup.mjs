// Global Browser & Environment Mock for Node.js Unit Testing

class MemoryStorage {
  constructor() {
    this.store = new Map();
  }
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  }
  setItem(key, value) {
    this.store.set(key, String(value));
  }
  removeItem(key) {
    this.store.delete(key);
  }
  clear() {
    this.store.clear();
  }
  get length() {
    return this.store.size;
  }
  key(index) {
    return Array.from(this.store.keys())[index] || null;
  }
}

if (!globalThis.localStorage) {
  globalThis.localStorage = new MemoryStorage();
}
if (!globalThis.sessionStorage) {
  globalThis.sessionStorage = new MemoryStorage();
}
if (!globalThis.window) {
  globalThis.window = globalThis;
}
if (!globalThis.navigator) {
  globalThis.navigator = {
    clipboard: {
      writeText: async (text) => text
    },
    userAgent: 'Node.js Test Environment'
  };
}
if (!globalThis.document) {
  globalThis.document = {
    createElement: (tag) => ({
      tagName: tag.toUpperCase(),
      setAttribute: () => {},
      removeAttribute: () => {},
      appendChild: () => {},
      removeChild: () => {},
      click: () => {},
      style: {}
    }),
    body: {
      appendChild: () => {},
      removeChild: () => {}
    }
  };
}

export function resetTestStorage() {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
}

