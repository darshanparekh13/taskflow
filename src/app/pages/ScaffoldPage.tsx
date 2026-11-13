// Phase 0 placeholder; replaced by the dashboard in Phase 1.
import { API_MODE } from '@/lib/apiClient';

export function Component() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-6">
      <h1 className="text-2xl font-semibold">TaskFlow</h1>
      <p className="text-muted-foreground">Scaffold ready · API mode: {API_MODE}</p>
    </main>
  );
}
