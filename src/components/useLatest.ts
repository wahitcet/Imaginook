import { useEffect, useRef } from 'react';

/** Keeps the newest values in a ref, so a PanResponder made once always calls fresh code. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
