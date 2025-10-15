import { useFrappeGetDocList, useFrappeAuth } from "frappe-react-sdk";
import { useState, useEffect } from "react";
import type { Task } from "../types/Projects/Task";
import type { SubTask } from "../types/Todo/SubTask";
import type { ToDo } from "../types/Desk/ToDo";

export interface EnrichedTask extends Task {
  project_name?: string;
  assignedTodo?: ToDo;
}

export interface EnrichedSubTask extends SubTask {
  task_subject?: string;
  project?: string; // Project ID from parent task
  project_name?: string; // Project display name
  assignedTodo?: ToDo;
}

export interface UserAssignedTasksData {
  tasks: EnrichedTask[];
  subTasks: EnrichedSubTask[];
  todos: ToDo[];
  isLoading: boolean;
  error?: any;
  mutate: () => void;
  currentUser?: any;
}

export class UserAssignedTaskService {
  // Get all tasks and subtasks assigned to current user
  static useUserAssignedTasks(): UserAssignedTasksData {
    const { currentUser } = useFrappeAuth();

    // Get all ToDos assigned to current user
    const {
      data: todos,
      isLoading: todosLoading,
      error: todosError,
      mutate: mutateTodos,
    } = useFrappeGetDocList<ToDo>(
      "ToDo",
      {
        fields: [
          "name",
          "status",
          "priority",
          "date",
          "allocated_to",
          "description",
          "reference_type",
          "reference_name",
          "assigned_by",
          "assigned_by_full_name",
          "creation",
          "modified",
        ],
        filters: [["allocated_to", "=", currentUser || ""]],
        orderBy: {
          field: "creation",
          order: "desc",
        },
        limit: 0,
      },
      currentUser ? "user-assigned-todos" : null
    );

    // Extract Task reference names
    const taskTodos = (todos || []).filter(
      (todo) => todo.reference_type === "Task"
    );
    const taskNames = taskTodos
      .map((todo) => todo.reference_name)
      .filter(Boolean) as string[];

    // Extract SubTask reference names
    const subTaskTodos = (todos || []).filter(
      (todo) => todo.reference_type === "SubTask"
    );
    const subTaskNames = subTaskTodos
      .map((todo) => todo.reference_name)
      .filter(Boolean) as string[];

    // Get Tasks details - Split into batches if too many to avoid URL length limit
    const BATCH_SIZE = 50; // Limit to avoid "Request Line is too large" error
    const taskBatches: string[][] = [];
    for (let i = 0; i < taskNames.length; i += BATCH_SIZE) {
      taskBatches.push(taskNames.slice(i, i + BATCH_SIZE));
    }

    // Fetch first batch using hook, rest using manual fetch
    const {
      data: tasksFirstBatch,
      isLoading: tasksLoading,
      error: tasksError,
      mutate: mutateTaskDetail,
    } = useFrappeGetDocList<Task>(
      "Task",
      {
        fields: [
          "name",
          "subject",
          "project",
          "status",
          "priority",
          "type",
          "expected_time",
          "actual_time",
          "exp_start_date",
          "exp_end_date",
          "progress",
          "is_group",
          "parent_task",
          "description",
          "company",
          "department",
        ],
        filters:
          taskBatches.length > 0 && taskBatches[0].length > 0
            ? [["name", "in", taskBatches[0]]]
            : [["name", "=", "nonexistent"]], // Prevent loading all tasks if no assigned tasks
        limit: 0,
      },
      taskBatches.length > 0 && taskBatches[0].length > 0 ? "user-assigned-tasks" : null
    );

    // Fetch remaining batches manually if needed
    const [tasksRemainingBatches, setTasksRemainingBatches] = useState<Task[]>([]);
    useEffect(() => {
      if (taskBatches.length <= 1) {
        setTasksRemainingBatches([]);
        return;
      }

      const fetchRemainingBatches = async () => {
        const allTasks: Task[] = [];
        for (let i = 1; i < taskBatches.length; i++) {
          try {
            const response = await fetch('/api/method/frappe.client.get_list', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
              },
              credentials: 'include',
              body: JSON.stringify({
                doctype: 'Task',
                fields: [
                  "name",
                  "subject",
                  "project",
                  "status",
                  "priority",
                  "type",
                  "expected_time",
                  "actual_time",
                  "exp_start_date",
                  "exp_end_date",
                  "progress",
                  "is_group",
                  "parent_task",
                  "description",
                  "company",
                  "department",
                ],
                filters: [["name", "in", taskBatches[i]]],
                limit_page_length: 0
              })
            });

            if (response.ok) {
              const result = await response.json();
              allTasks.push(...(result.message || []));
            }
          } catch (error) {
            console.error('Error fetching task batch:', error);
          }
        }
        setTasksRemainingBatches(allTasks);
      };

      fetchRemainingBatches();
    }, [taskNames.join(',')]);

    const tasks = [...(tasksFirstBatch || []), ...tasksRemainingBatches];

    // Get SubTasks details - Split into batches to avoid URL length limit
    const subTaskBatches: string[][] = [];
    for (let i = 0; i < subTaskNames.length; i += BATCH_SIZE) {
      subTaskBatches.push(subTaskNames.slice(i, i + BATCH_SIZE));
    }

    const {
      data: subTasksFirstBatch,
      isLoading: subTasksLoading,
      error: subTasksError,
      mutate: mutateSubTaskDetail,
    } = useFrappeGetDocList<SubTask>(
      "SubTask",
      {
        fields: [
          "name",
          "subject",
          "task",
          "status",
          "start_date",
          "end_date",
          "description",
          "assigned_to",
          "progress"
        ],
        filters:
          subTaskBatches.length > 0 && subTaskBatches[0].length > 0
            ? [["name", "in", subTaskBatches[0]]]
            : [["name", "=", "nonexistent"]], // Prevent loading all subtasks if no assigned subtasks
        limit: 0,
      },
      subTaskBatches.length > 0 && subTaskBatches[0].length > 0 ? "user-assigned-subtasks" : null
    );

    // Fetch remaining subtask batches manually
    const [subTasksRemainingBatches, setSubTasksRemainingBatches] = useState<SubTask[]>([]);
    useEffect(() => {
      if (subTaskBatches.length <= 1) {
        setSubTasksRemainingBatches([]);
        return;
      }

      const fetchRemainingBatches = async () => {
        const allSubTasks: SubTask[] = [];
        for (let i = 1; i < subTaskBatches.length; i++) {
          try {
            const response = await fetch('/api/method/frappe.client.get_list', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
              },
              credentials: 'include',
              body: JSON.stringify({
                doctype: 'SubTask',
                fields: [
                  "name",
                  "subject",
                  "task",
                  "status",
                  "start_date",
                  "end_date",
                  "description",
                  "assigned_to",
                  "progress"
                ],
                filters: [["name", "in", subTaskBatches[i]]],
                limit_page_length: 0
              })
            });

            if (response.ok) {
              const result = await response.json();
              allSubTasks.push(...(result.message || []));
            }
          } catch (error) {
            console.error('Error fetching subtask batch:', error);
          }
        }
        setSubTasksRemainingBatches(allSubTasks);
      };

      fetchRemainingBatches();
    }, [subTaskNames.join(',')]);

    const subTasks = [...(subTasksFirstBatch || []), ...subTasksRemainingBatches];

    // Get unique parent task names from subtasks to fetch their details
    const parentTaskNames = [
      ...new Set((subTasks || []).map((st) => st.task).filter(Boolean)),
    ] as string[];

    // Get parent task details for subtasks - Split into batches
    const parentTaskBatches: string[][] = [];
    for (let i = 0; i < parentTaskNames.length; i += BATCH_SIZE) {
      parentTaskBatches.push(parentTaskNames.slice(i, i + BATCH_SIZE));
    }

    const { data: parentTasksFirstBatch } = useFrappeGetDocList<Task>(
      "Task",
      {
        fields: ["name", "subject", "project"],
        filters:
          parentTaskBatches.length > 0 && parentTaskBatches[0].length > 0
            ? [["name", "in", parentTaskBatches[0]]]
            : [["name", "=", "nonexistent"]],
        limit: 0,
      },
      parentTaskBatches.length > 0 && parentTaskBatches[0].length > 0 ? "parent-tasks-for-subtasks" : null
    );

    // Fetch remaining parent task batches
    const [parentTasksRemainingBatches, setParentTasksRemainingBatches] = useState<Task[]>([]);
    useEffect(() => {
      if (parentTaskBatches.length <= 1) {
        setParentTasksRemainingBatches([]);
        return;
      }

      const fetchRemainingBatches = async () => {
        const allParentTasks: Task[] = [];
        for (let i = 1; i < parentTaskBatches.length; i++) {
          try {
            const response = await fetch('/api/method/frappe.client.get_list', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
              },
              credentials: 'include',
              body: JSON.stringify({
                doctype: 'Task',
                fields: ["name", "subject", "project"],
                filters: [["name", "in", parentTaskBatches[i]]],
                limit_page_length: 0
              })
            });

            if (response.ok) {
              const result = await response.json();
              allParentTasks.push(...(result.message || []));
            }
          } catch (error) {
            console.error('Error fetching parent task batch:', error);
          }
        }
        setParentTasksRemainingBatches(allParentTasks);
      };

      fetchRemainingBatches();
    }, [parentTaskNames.join(',')]);

    const parentTasks = [...(parentTasksFirstBatch || []), ...parentTasksRemainingBatches];

    // Get unique project names
    const projectNames = [
      ...new Set([
        ...(tasks || []).map((task) => task.project).filter(Boolean),
        ...(parentTasks || []).map((task) => task.project).filter(Boolean),
      ]),
    ] as string[];

    // Get project details - Split into batches
    const projectBatches: string[][] = [];
    for (let i = 0; i < projectNames.length; i += BATCH_SIZE) {
      projectBatches.push(projectNames.slice(i, i + BATCH_SIZE));
    }

    const { data: projectsFirstBatch } = useFrappeGetDocList(
      "Project",
      {
        fields: ["name", "project_name"],
        filters:
          projectBatches.length > 0 && projectBatches[0].length > 0
            ? [["name", "in", projectBatches[0]]]
            : [["name", "=", "nonexistent"]],
        limit: 0,
      },
      projectBatches.length > 0 && projectBatches[0].length > 0 ? "projects-for-assigned-tasks" : null
    );

    // Fetch remaining project batches
    const [projectsRemainingBatches, setProjectsRemainingBatches] = useState<any[]>([]);
    useEffect(() => {
      if (projectBatches.length <= 1) {
        setProjectsRemainingBatches([]);
        return;
      }

      const fetchRemainingBatches = async () => {
        const allProjects: any[] = [];
        for (let i = 1; i < projectBatches.length; i++) {
          try {
            const response = await fetch('/api/method/frappe.client.get_list', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
              },
              credentials: 'include',
              body: JSON.stringify({
                doctype: 'Project',
                fields: ["name", "project_name"],
                filters: [["name", "in", projectBatches[i]]],
                limit_page_length: 0
              })
            });

            if (response.ok) {
              const result = await response.json();
              allProjects.push(...(result.message || []));
            }
          } catch (error) {
            console.error('Error fetching project batch:', error);
          }
        }
        setProjectsRemainingBatches(allProjects);
      };

      fetchRemainingBatches();
    }, [projectNames.join(',')]);

    const projects = [...(projectsFirstBatch || []), ...projectsRemainingBatches];

    // Create project name mapping
    const projectNameMap = (projects || []).reduce(
      (acc: Record<string, string>, project: any) => {
        acc[project.name] = project.project_name || project.name;
        return acc;
      },
      {}
    );

    // Create parent task mapping
    const parentTaskMap = (parentTasks || []).reduce(
      (acc: Record<string, Task>, task: Task) => {
        acc[task.name] = task;
        return acc;
      },
      {}
    );

    // Create todo mapping
    const todoMap = (todos || []).reduce(
      (acc: Record<string, ToDo>, todo: ToDo) => {
        if (todo.reference_name) {
          acc[todo.reference_name] = todo;
        }
        return acc;
      },
      {}
    );

    // Enrich tasks with project names and todo info
    const enrichedTasks: EnrichedTask[] = (tasks || []).map((task) => ({
      ...task,
      project_name: task.project ? projectNameMap[task.project] : undefined,
      assignedTodo: todoMap[task.name],
    }));

    // Enrich subtasks with task and project info
    const enrichedSubTasks: EnrichedSubTask[] = (subTasks || []).map(
      (subTask) => {
        const parentTask = subTask.task
          ? parentTaskMap[subTask.task]
          : undefined;
        return {
          ...subTask,
          task_subject: parentTask?.subject,
          project: parentTask?.project, // Project ID from parent task
          project_name: parentTask?.project
            ? projectNameMap[parentTask.project]
            : undefined,
          assignedTodo: todoMap[subTask.name],
        };
      }
    );

    const isLoading = todosLoading || tasksLoading || subTasksLoading;
    const error = todosError || tasksError || subTasksError;

    const mutate = () => {
      mutateTodos();
      mutateTaskDetail();
      mutateSubTaskDetail();
    };

    return {
      tasks: enrichedTasks,
      subTasks: enrichedSubTasks,
      todos: todos || [],
      isLoading,
      error,
      mutate,
      currentUser,
    };
  }

}
// Export hook for easier usage
export const useUserAssignedTasks = UserAssignedTaskService.useUserAssignedTasks;
