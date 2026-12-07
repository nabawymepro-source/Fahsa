// The tests the customer has picked, shared by every screen (home, browse, packages) like a cart.
import { useSyncExternalStore } from 'react';

let picked: string[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const cart = {
  get: () => picked,
  toggle(id: string) {
    picked = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    emit();
  },
  set(ids: string[]) {
    picked = [...new Set(ids)];
    emit();
  },
  clear() {
    picked = [];
    emit();
  },
};

export function useCart(): string[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    cart.get,
    cart.get,
  );
}
