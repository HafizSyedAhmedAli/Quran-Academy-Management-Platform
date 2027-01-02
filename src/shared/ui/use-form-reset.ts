import { useEffect, useRef } from 'react';

/** Runs `reset` when the form around the returned hidden input is reset. */
export function useFormReset(reset: () => void) {
  const ref = useRef<HTMLInputElement>(null);
  const latest = useRef(reset);
  useEffect(() => {
    latest.current = reset;
  });
  useEffect(() => {
    const form = ref.current?.form;
    const onReset = () => latest.current();
    form?.addEventListener('reset', onReset);
    return () => form?.removeEventListener('reset', onReset);
  }, []);
  return ref;
}
