import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";

export function filterProjectTasks(
  project: ProjectWithTasks,
  keep: (task: Task) => boolean,
): ProjectWithTasks {
  return {
    ...project,
    // Reuse untouched columns so memoized board columns skip re-rendering.
    columns: (project.columns ?? []).map((column) => {
      const tasks = column.tasks.filter(keep);
      return tasks.length === column.tasks.length
        ? column
        : { ...column, tasks };
    }),
    plannedTasks: (project.plannedTasks ?? []).filter(keep),
    archivedTasks: (project.archivedTasks ?? []).filter(keep),
  };
}
