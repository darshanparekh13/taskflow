import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Project } from '@/types/api';
import { useToggleFavorite } from '../hooks';

export function FavoriteButton({ project, className }: { project: Project; className?: string }) {
  const toggle = useToggleFavorite();
  const label = project.isFavorite
    ? `Remove ${project.name} from favorites`
    : `Add ${project.name} to favorites`;
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn('size-8', className)}
      aria-label={label}
      aria-pressed={project.isFavorite}
      title={label}
      onClick={(e) => {
        e.preventDefault(); // cards are links
        toggle.mutate({ id: project.id, on: !project.isFavorite });
      }}
    >
      <Star
        className={cn(
          project.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground',
        )}
      />
    </Button>
  );
}
