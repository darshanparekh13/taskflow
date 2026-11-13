import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTask } from '../hooks';
import { TaskDetail } from '../components/TaskDetail';

export function Component() {
  const { taskId = '' } = useParams();
  const navigate = useNavigate();
  const { data: task } = useTask(taskId);
  return (
    <div className="mx-auto max-w-6xl">
      {task && (
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-4">
          <Link to={`/projects/${task.projectId}/board`}>
            <ArrowLeft /> Back to board
          </Link>
        </Button>
      )}
      <TaskDetail
        taskId={taskId}
        layout="page"
        onDeleted={() =>
          navigate(task ? `/projects/${task.projectId}/board` : '/my-tasks', { replace: true })
        }
      />
    </div>
  );
}
