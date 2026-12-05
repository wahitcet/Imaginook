import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import type { View } from 'react-native';

import { storage } from '@/store/storage';
import { TOURS, type TourId } from './tours';

const STORAGE_KEY = 'imaginook.tours.v1';

type Saved = { seen: string[]; speech: boolean };
type Active = { id: TourId; step: number };
type Node = ComponentRef<typeof View> | null;

type TourContext = {
  ready: boolean;
  seen: string[];
  speech: boolean;
  active: Active | null;
  setSpeech: (on: boolean) => void;
  /** Shows a tour from its first step (also when it was seen before). */
  start: (id: TourId) => void;
  next: () => void;
  skip: () => void;
  /** Something happened in the app (a tap, a block added...): a step waiting for it moves on. */
  emit: (event: string) => void;
  /** Ref for a view a tour step can point at. */
  target: (id: string) => (node: Node) => void;
  /** The view registered for a target id, if it is on screen. */
  node: (id: string) => Node;
  resetSeen: () => void;
};

const Ctx = createContext<TourContext | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const nodes = useRef(new Map<string, Node>());
  const refs = useRef(new Map<string, (node: Node) => void>());

  useEffect(() => {
    storage
      .getItem(STORAGE_KEY)
      .then((raw) => setSaved({ seen: [], speech: true, ...(raw ? (JSON.parse(raw) as Partial<Saved>) : {}) }))
      .catch(() => setSaved({ seen: [], speech: true }));
  }, []);
  useEffect(() => {
    if (saved) storage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved]);

  const markSeen = useCallback((id: TourId) => setSaved((s) => (s && !s.seen.includes(id) ? { ...s, seen: [...s.seen, id] } : s)), []);

  const start = useCallback((id: TourId) => setActive({ id, step: 0 }), []);
  const next = useCallback(() => {
    setActive((a) => {
      if (!a) return a;
      if (a.step + 1 < TOURS[a.id].length) return { ...a, step: a.step + 1 };
      markSeen(a.id);
      return null;
    });
  }, [markSeen]);
  const skip = useCallback(() => {
    setActive((a) => {
      if (a) markSeen(a.id);
      return null;
    });
  }, [markSeen]);
  const emit = useCallback(
    (event: string) => {
      setActive((a) => {
        if (!a || TOURS[a.id][a.step]?.waitFor !== event) return a;
        if (a.step + 1 < TOURS[a.id].length) return { ...a, step: a.step + 1 };
        markSeen(a.id);
        return null;
      });
    },
    [markSeen],
  );

  const target = useCallback((id: string) => {
    let ref = refs.current.get(id);
    if (!ref) {
      ref = (node: Node) => {
        if (node) nodes.current.set(id, node);
        else nodes.current.delete(id);
      };
      refs.current.set(id, ref);
    }
    return ref;
  }, []);
  const node = useCallback((id: string) => nodes.current.get(id) ?? null, []);

  const value = useMemo<TourContext>(
    () => ({
      ready: !!saved,
      seen: saved?.seen ?? [],
      speech: saved?.speech ?? true,
      active,
      setSpeech: (on) => setSaved((s) => (s ? { ...s, speech: on } : s)),
      start,
      next,
      skip,
      emit,
      target,
      node,
      resetSeen: () => setSaved((s) => (s ? { ...s, seen: [] } : s)),
    }),
    [saved, active, start, next, skip, emit, target, node],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTourContext() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useTourContext must be used inside TourProvider');
  return ctx;
}

/** Starts a screen's tour the first time the child comes here. */
export function useFirstVisitTour(id: TourId | undefined, enabled = true) {
  const { ready, seen, active, start } = useTourContext();
  const due = !!id && enabled && ready && !seen.includes(id) && !active;
  useEffect(() => {
    if (!due || !id) return;
    // A moment to let the screen settle (and slide in) before the guide appears.
    const timer = setTimeout(() => start(id), 700);
    return () => clearTimeout(timer);
  }, [due, id, start]);
}
