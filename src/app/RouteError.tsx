import { useRouteError } from 'react-router-dom';
import { ErrorState } from '@/components/ErrorState';
import { errorMessage } from '@/lib/queryClient';

/** Router-level error boundary (also catches failed lazy-chunk loads). */
export function RouteError() {
  const error = useRouteError();
  return (
    <ErrorState
      title="This page crashed"
      message={errorMessage(error)}
      onRetry={() => window.location.reload()}
    />
  );
}
