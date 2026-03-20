// Event bus for decoupled system communication
const EventBus = {
  _handlers: {},

  subscribe(eventName, handler) {
    if (!this._handlers[eventName]) {
      this._handlers[eventName] = [];
    }
    this._handlers[eventName].push(handler);
  },

  emit(eventName, data) {
    const handlers = this._handlers[eventName];
    if (!handlers) return;
    for (const handler of handlers) {
      try {
        handler(data);
      } catch (e) {
        console.error(`EventBus error in '${eventName}':`, e);
      }
    }
  },

  unsubscribe(eventName, handler) {
    const handlers = this._handlers[eventName];
    if (!handlers) return;
    const idx = handlers.indexOf(handler);
    if (idx >= 0) handlers.splice(idx, 1);
  },

  clear() {
    this._handlers = {};
  }
};
