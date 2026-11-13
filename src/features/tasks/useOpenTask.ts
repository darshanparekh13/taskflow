import { useSearchParams } from 'react-router-dom';

/** Link target that opens a task in the drawer while keeping the current page and filters. */
export function useOpenTask() {
  const [, setParams] = useSearchParams();
  return (id: string) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set('task', id);
      return next;
    });
}
