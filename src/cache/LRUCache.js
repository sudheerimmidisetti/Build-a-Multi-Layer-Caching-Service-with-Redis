import Node from './Node.js';
import { recordEviction } from './metrics.js';

class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.size = 0;
    this.map = new Map();

    // Sentinel nodes — avoids null checks on every operation
    this.head = new Node('__head__', null);
    this.tail = new Node('__tail__', null);
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  get(key) {
    const node = this.map.get(key);
    if (!node) return null;

    this._moveToHead(node);
    return node.value;
  }

  put(key, value) {
    const existing = this.map.get(key);

    if (existing) {
      existing.value = value;
      this._moveToHead(existing);
      return;
    }

    const node = new Node(key, value);
    this.map.set(key, node);
    this._addToHead(node);
    this.size++;

    if (this.size > this.capacity) {
      const evicted = this._removeTail();
      this.map.delete(evicted.key);
      this.size--;
      recordEviction();
    }
  }

  delete(key) {
    const node = this.map.get(key);
    if (!node) return false;

    this._removeNode(node);
    this.map.delete(key);
    this.size--;
    return true;
  }

  // --- internal linked list operations ---

  _addToHead(node) {
    node.prev = this.head;
    node.next = this.head.next;
    this.head.next.prev = node;
    this.head.next = node;
  }

  _removeNode(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
    node.prev = null;
    node.next = null;
  }

  _moveToHead(node) {
    this._removeNode(node);
    this._addToHead(node);
  }

  _removeTail() {
    const node = this.tail.prev;
    this._removeNode(node);
    return node;
  }
}

export default LRUCache;
