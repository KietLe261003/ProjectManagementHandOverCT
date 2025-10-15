import React, { useState, useEffect } from 'react';
import { useFrappeGetDocList } from 'frappe-react-sdk';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CreateProjectPhase } from './phase/CreateProjectPhase';
import { usePhaseProgressAutoUpdate } from '@/hooks/usePhaseProgressAutoUpdate';
import { CreateTask } from './task/CreateTask';

interface ProjectTaskManagementProps {
  projectName: string;
  onViewPhaseDetails?: (phase: any) => void;
  onViewTaskDetails?: (task: any) => void;
  onViewSubTaskDetails?: (subtask: any) => void;
}

// Helper function to fetch data in batches to avoid "Request Line is too large" error
const fetchInBatches = async <T,>(
  doctype: string,
  fields: string[],
  filterField: string,
  values: string[],
  batchSize: number = 50
): Promise<T[]> => {
  if (values.length === 0) return [];

  const batches: string[][] = [];
  for (let i = 0; i < values.length; i += batchSize) {
    batches.push(values.slice(i, i + batchSize));
  }

  const allResults: T[] = [];
  for (const batch of batches) {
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
          doctype,
          fields,
          filters: [[filterField, 'in', batch]],
          limit_page_length: 0
        })
      });

      if (response.ok) {
        const result = await response.json();
        allResults.push(...(result.message || []));
      }
    } catch (error) {
      console.error(`Error fetching ${doctype} batch:`, error);
    }
  }

  return allResults;
};

export const ProjectTaskManagement: React.FC<ProjectTaskManagementProps> = ({
  projectName,
  onViewPhaseDetails,
  onViewTaskDetails,
  onViewSubTaskDetails
}) => {
  const [expandedPhases, setExpandedPhases] = useState<Set<string>>(new Set());
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [isCreatePhaseModalOpen, setIsCreatePhaseModalOpen] = useState(false);
  const [phasesWithTasks, setPhasesWithTasks] = useState<any[]>([]);
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);

  // Fetch project phases list first
  const { data: phasesList, isLoading: phasesLoading, mutate: mutatePhases } = useFrappeGetDocList('project_phase', {
    fields: ['name', 'subject', 'status', 'priority', 'start_date', 'end_date', 'progress', 'details', 'costing'],
    filters: [['project', '=', projectName]],
    orderBy: { field: 'start_date', order: 'asc' },
    limit: 0 // Get all phases
  });

  // Fetch tasks for phase tasks display only (not for standalone task creation)
  const { data: tasks, isLoading: tasksLoading, mutate: mutateTasks } = useFrappeGetDocList('Task', {
    fields: ['name', 'subject', 'status', 'priority', 'project', 'exp_start_date', 'exp_end_date', 'progress'],
    filters: [['project', '=', projectName]],
    orderBy: { field: 'exp_start_date', order: 'asc' },
    limit: 0 // Get all tasks for phase task references
  });

  // Get task names from phases to filter subtasks
  const phaseTaskNames = phasesWithTasks.flatMap(phase =>
    phase.tasks?.map((phaseTask: any) => phaseTask.task) || []
  );

  const BATCH_SIZE = 50; // Limit to avoid "Request Line is too large" error
  const shouldUseBatchForSubtasks = phaseTaskNames.length > BATCH_SIZE;

  // Fetch subtasks - use first batch with hook, rest manually
  const subtaskBatches: string[][] = [];
  if (shouldUseBatchForSubtasks) {
    for (let i = 0; i < phaseTaskNames.length; i += BATCH_SIZE) {
      subtaskBatches.push(phaseTaskNames.slice(i, i + BATCH_SIZE));
    }
  }

  const { data: subtasksFirstBatch, isLoading: subtasksLoading, mutate: mutateSubtasks } = useFrappeGetDocList('SubTask', {
    fields: ['name', 'subject', 'task', 'status', 'progress', 'start_date', 'end_date', 'description', 'priority'],
    filters: shouldUseBatchForSubtasks
      ? (subtaskBatches.length > 0 ? [['task', 'in', subtaskBatches[0]]] : [['task', '=', 'dummy-non-existent-task']])
      : (phaseTaskNames.length > 0 ? [['task', 'in', phaseTaskNames]] : [['task', '=', 'dummy-non-existent-task']]),
    orderBy: { field: 'start_date', order: 'asc' },
    limit: 0
  });

  // Fetch remaining subtask batches manually
  const [subtasksRemainingBatches, setSubtasksRemainingBatches] = useState<any[]>([]);
  useEffect(() => {
    if (!shouldUseBatchForSubtasks || subtaskBatches.length <= 1) {
      setSubtasksRemainingBatches([]);
      return;
    }

    const fetchRemaining = async () => {
      const remaining = await fetchInBatches<any>(
        'SubTask',
        ['name', 'subject', 'task', 'status', 'progress', 'start_date', 'end_date', 'description', 'priority'],
        'task',
        phaseTaskNames.slice(BATCH_SIZE), // Skip first batch already fetched by hook
        BATCH_SIZE
      );
      setSubtasksRemainingBatches(remaining);
    };

    fetchRemaining();
  }, [phaseTaskNames.join(','), shouldUseBatchForSubtasks]);

  const subtasks = shouldUseBatchForSubtasks
    ? [...(subtasksFirstBatch || []), ...subtasksRemainingBatches]
    : subtasksFirstBatch;

  // Fetch assignment data for phases
  const { data: phaseAssignments } = useFrappeGetDocList('ToDo', {
    fields: ['name', 'allocated_to', 'reference_name'],
    filters: [
      ['reference_type', '=', 'project_phase'],
      ['reference_name', 'in', phasesList?.map(p => p.name) || []]
    ],
    limit: 0
  });

  // Fetch assignment data for tasks - use batch if too many
  const taskNames = tasks?.map(t => t.name) || [];
  const shouldUseBatchForTaskAssignments = taskNames.length > BATCH_SIZE;

  const { data: taskAssignmentsFirstBatch } = useFrappeGetDocList('ToDo', {
    fields: ['name', 'allocated_to', 'reference_name'],
    filters: shouldUseBatchForTaskAssignments
      ? [
        ['reference_type', '=', 'Task'],
        ['reference_name', 'in', taskNames.slice(0, BATCH_SIZE)]
      ]
      : [
        ['reference_type', '=', 'Task'],
        ['reference_name', 'in', taskNames]
      ],
    limit: 0
  });

  // Fetch remaining task assignments
  const [taskAssignmentsRemaining, setTaskAssignmentsRemaining] = useState<any[]>([]);
  useEffect(() => {
    if (!shouldUseBatchForTaskAssignments || taskNames.length <= BATCH_SIZE) {
      setTaskAssignmentsRemaining([]);
      return;
    }

    const fetchRemaining = async () => {
      const remaining: any[] = [];
      const batches: string[][] = [];
      for (let i = BATCH_SIZE; i < taskNames.length; i += BATCH_SIZE) {
        batches.push(taskNames.slice(i, i + BATCH_SIZE));
      }

      for (const batch of batches) {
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
              doctype: 'ToDo',
              fields: ['name', 'allocated_to', 'reference_name'],
              filters: [
                ['reference_type', '=', 'Task'],
                ['reference_name', 'in', batch]
              ],
              limit_page_length: 0
            })
          });

          if (response.ok) {
            const result = await response.json();
            remaining.push(...(result.message || []));
          }
        } catch (error) {
          console.error('Error fetching task assignments batch:', error);
        }
      }
      setTaskAssignmentsRemaining(remaining);
    };

    fetchRemaining();
  }, [taskNames.join(','), shouldUseBatchForTaskAssignments]);

  const taskAssignments = shouldUseBatchForTaskAssignments
    ? [...(taskAssignmentsFirstBatch || []), ...taskAssignmentsRemaining]
    : taskAssignmentsFirstBatch;

  // Fetch assignment data for subtasks - use batch if too many
  const subtaskNames = subtasks?.map(s => s.name) || [];
  const shouldUseBatchForSubtaskAssignments = subtaskNames.length > BATCH_SIZE;

  const { data: subtaskAssignmentsFirstBatch } = useFrappeGetDocList('ToDo', {
    fields: ['name', 'allocated_to', 'reference_name'],
    filters: shouldUseBatchForSubtaskAssignments
      ? [
        ['reference_type', '=', 'SubTask'],
        ['reference_name', 'in', subtaskNames.slice(0, BATCH_SIZE)]
      ]
      : [
        ['reference_type', '=', 'SubTask'],
        ['reference_name', 'in', subtaskNames]
      ],
    limit: 0
  });

  // Fetch remaining subtask assignments
  const [subtaskAssignmentsRemaining, setSubtaskAssignmentsRemaining] = useState<any[]>([]);
  useEffect(() => {
    if (!shouldUseBatchForSubtaskAssignments || subtaskNames.length <= BATCH_SIZE) {
      setSubtaskAssignmentsRemaining([]);
      return;
    }

    const fetchRemaining = async () => {
      const remaining: any[] = [];
      const batches: string[][] = [];
      for (let i = BATCH_SIZE; i < subtaskNames.length; i += BATCH_SIZE) {
        batches.push(subtaskNames.slice(i, i + BATCH_SIZE));
      }

      for (const batch of batches) {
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
              doctype: 'ToDo',
              fields: ['name', 'allocated_to', 'reference_name'],
              filters: [
                ['reference_type', '=', 'SubTask'],
                ['reference_name', 'in', batch]
              ],
              limit_page_length: 0
            })
          });

          if (response.ok) {
            const result = await response.json();
            remaining.push(...(result.message || []));
          }
        } catch (error) {
          console.error('Error fetching subtask assignments batch:', error);
        }
      }
      setSubtaskAssignmentsRemaining(remaining);
    };

    fetchRemaining();
  }, [subtaskNames.join(','), shouldUseBatchForSubtaskAssignments]);

  const subtaskAssignments = shouldUseBatchForSubtaskAssignments
    ? [...(subtaskAssignmentsFirstBatch || []), ...subtaskAssignmentsRemaining]
    : subtaskAssignmentsFirstBatch;

  // Get unique assignees to fetch user details
  const allAssignees = [
    ...(phaseAssignments?.map(a => a.allocated_to) || []),
    ...(taskAssignments?.map(a => a.allocated_to) || []),
    ...(subtaskAssignments?.map(a => a.allocated_to) || [])
  ].filter((email, index, arr) => email && arr.indexOf(email) === index);

  // Fetch user details for all assignees
  const { data: userDetails } = useFrappeGetDocList('User', {
    fields: ['name', 'full_name', 'email'],
    filters: allAssignees.length > 0 ? [['name', 'in', allAssignees]] : [['name', '=', 'dummy-non-existent-user']],
    limit: 0
  });

  // Utility functions to get assignee full name from assignment data
  const getPhaseAssignee = (phaseName: string) => {
    const assignment = phaseAssignments?.find(a => a.reference_name === phaseName);
    if (!assignment?.allocated_to) return null;
    const user = userDetails?.find(u => u.name === assignment.allocated_to);
    return user?.full_name || assignment.allocated_to;
  };

  const getTaskAssignee = (taskName: string) => {
    const assignment = taskAssignments?.find(a => a.reference_name === taskName);
    if (!assignment?.allocated_to) return null;
    const user = userDetails?.find(u => u.name === assignment.allocated_to);
    return user?.full_name || assignment.allocated_to;
  };

  const getSubtaskAssignee = (subtaskName: string) => {
    const assignment = subtaskAssignments?.find(a => a.reference_name === subtaskName);
    if (!assignment?.allocated_to) return null;
    const user = userDetails?.find(u => u.name === assignment.allocated_to);
    return user?.full_name || assignment.allocated_to;
  };

  // Use auto-update hook for realtime phase progress updates
  usePhaseProgressAutoUpdate(projectName, () => {
    mutatePhases();
  });

  // Fetch individual phase documents to get child table data
  useEffect(() => {
    if (phasesList && phasesList.length > 0) {
      const fetchPhasesWithTasks = async () => {
        const results = [];
        for (const phase of phasesList) {
          try {
            // Use frappe.client.get to get full document with child tables
            const response = await fetch(`/api/resource/project_phase/${phase.name}`, {
              headers: {
                'Accept': 'application/json',
                'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
              },
              credentials: 'include'
            });

            if (response.ok) {
              const phaseDoc = await response.json();
              results.push(phaseDoc.data);
            } else {
              console.warn('Failed to fetch phase:', phase.name);
              // Fallback to the basic phase data
              results.push(phase);
            }
          } catch (error) {
            console.error('Error fetching phase:', phase.name, error);
            // Fallback to the basic phase data
            results.push(phase);
          }
        }
        setPhasesWithTasks(results);
      };

      fetchPhasesWithTasks();
    } else {
      setPhasesWithTasks([]);
    }
  }, [phasesList?.length, phasesList?.map(p => p.name).join(',')]);  // More stable dependencies

  const togglePhase = (phaseId: string) => {
    const newExpanded = new Set(expandedPhases);
    if (newExpanded.has(phaseId)) {
      newExpanded.delete(phaseId);
    } else {
      newExpanded.add(phaseId);
    }
    setExpandedPhases(newExpanded);
  };

  const toggleTask = (taskId: string) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
    }
    setExpandedTasks(newExpanded);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-100 text-green-800';
      case 'Working':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-blue-100 text-blue-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return 'bg-red-100 text-red-800';
      case 'High':
        return 'bg-orange-100 text-orange-800';
      case 'Medium':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-green-100 text-green-800';
    }
  };

  if (phasesLoading || tasksLoading || subtasksLoading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse bg-gray-200 h-20 rounded-lg"></div>
        <div className="animate-pulse bg-gray-200 h-20 rounded-lg"></div>
        <div className="animate-pulse bg-gray-200 h-20 rounded-lg"></div>
      </div>
    );
  }

  const projectPhases = phasesWithTasks.length > 0 ? phasesWithTasks : phasesList || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-gray-900">Project Phases</h3>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="flex items-center gap-2"
            onClick={() => setIsCreateTaskModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
          <Button
            size="sm"
            className="flex items-center gap-2"
            onClick={() => setIsCreatePhaseModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Add Phase
          </Button>
        </div>
      </div>

      {/* Phase Tree */}
      <div className="bg-white border border-gray-200 rounded-lg">
        {/* Header Row */}
        <div className="bg-gray-50 px-6 py-3 border-b border-gray-200 grid grid-cols-12 gap-3 text-sm font-medium text-gray-700">
          <div className="col-span-5">Phase / Task</div>
          <div className="col-span-1 text-center">Status</div>
          <div className="col-span-1 text-center">Priority</div>
          <div className="col-span-1 text-center">Progress</div>
          <div className="col-span-2 text-center">Assignee</div>
          <div className="col-span-1 text-center">Start Date</div>
          <div className="col-span-1 text-center">End Date</div>
        </div>

        <div className="divide-y divide-gray-100">
          {projectPhases.map((phase: any) => {
            const isPhaseExpanded = expandedPhases.has(phase.name);
            const phaseTaskList = phase.tasks || [];

            return (
              <div key={phase.name}>
                {/* Phase Row */}
                <div
                  className="bg-white hover:bg-blue-50 transition-colors cursor-pointer group"
                  onClick={() => togglePhase(phase.name)}
                  onDoubleClick={() => onViewPhaseDetails && onViewPhaseDetails(phase)}
                >
                  <div className="grid grid-cols-12 gap-3 py-3 px-6 border-b border-gray-100 items-center">
                    {/* Phase Name Column */}
                    <div className="col-span-5 flex items-center">
                      {phaseTaskList.length > 0 && (
                        <button
                          className="mr-2 p-1 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
                          type="button"
                          aria-label={isPhaseExpanded ? "Collapse" : "Expand"}
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePhase(phase.name);
                          }}
                        >
                          {isPhaseExpanded ? (
                            <ChevronDown className="h-4 w-4 text-gray-600" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-gray-600" />
                          )}
                        </button>
                      )}
                      {phaseTaskList.length === 0 && (
                        <div className="mr-2 p-1 flex-shrink-0 w-6 h-6"></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div
                          className="font-medium text-blue-900 text-lg truncate group-hover:text-blue-700 transition-colors"
                          title={phase.subject || phase.name}
                        >
                          {phase.subject || phase.name}
                        </div>
                      </div>
                    </div>

                    {/* Status Column */}
                    <div className="col-span-1 text-center">
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(phase.status || 'Open')}`}>
                        {phase.status || 'Open'}
                      </span>
                    </div>

                    {/* Priority Column */}
                    <div className="col-span-1 text-center">
                      {phase.priority && (
                        <span className={`px-1 py-1 text-xs font-semibold rounded-full ${getPriorityColor(phase.priority)}`}>
                          {phase.priority}
                        </span>
                      )}
                    </div>

                    {/* Progress Column */}
                    <div className="col-span-1 text-center">
                      <div className="flex items-center justify-center">
                        <div className="w-12 bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${phase.progress || 0}%` }}
                          ></div>
                        </div>
                        <span className="ml-2 text-xs text-gray-600">
                          {phase.progress || 0}%
                        </span>
                      </div>
                    </div>

                    {/* Assignee Column */}
                    <div className="col-span-2 text-center text-sm text-gray-600">
                      {getPhaseAssignee(phase.name) || '-'}
                    </div>

                    {/* Start Date Column */}
                    <div className="col-span-1 text-center text-sm text-gray-600">
                      {phase.start_date || '-'}
                    </div>

                    {/* End Date Column */}
                    <div className="col-span-1 text-center text-sm text-gray-600">
                      {phase.end_date || '-'}
                    </div>
                  </div>
                </div>

                {/* Phase Tasks */}
                {isPhaseExpanded && phaseTaskList.length > 0 && (
                  <div className="bg-green-50/20">
                    {phaseTaskList.map((phaseTask: any, index: number) => {
                      // Find the actual task data for better display
                      const taskData = tasks?.find((t: any) => t.name === phaseTask.task);
                      const displayTask = taskData || {
                        name: phaseTask.task,
                        subject: phaseTask.task,
                        status: 'Open'
                      };

                      // Get subtasks for this task
                      const taskSubtasks = subtasks?.filter((sub: any) => sub.task === phaseTask.task) || [];
                      const hasSubtasks = taskSubtasks.length > 0;
                      const isTaskExpanded = expandedTasks.has(phaseTask.task);

                      return (
                        <div key={`phase-task-${index}`}>
                          {/* Phase Task Row */}
                          <div
                            className="grid grid-cols-12 gap-3 py-3 px-12 border-b border-green-100 items-center hover:bg-green-100 cursor-pointer group transition-colors"
                            onClick={() => hasSubtasks && toggleTask(phaseTask.task)}
                            onDoubleClick={() => onViewTaskDetails && onViewTaskDetails(displayTask)}
                          >
                            <div className="col-span-5 flex items-center text-green-900 group-hover:text-green-700 transition-colors">
                              {hasSubtasks && (
                                <button
                                  className="mr-2 p-1 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
                                  type="button"
                                  aria-label={isTaskExpanded ? "Collapse" : "Expand"}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleTask(phaseTask.task);
                                  }}
                                >
                                  {isTaskExpanded ? (
                                    <ChevronDown className="h-4 w-4 text-gray-600" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4 text-gray-600" />
                                  )}
                                </button>
                              )}
                              {!hasSubtasks && (
                                <div className="mr-2 p-1 flex-shrink-0 w-6 h-6"></div>
                              )}
                              <span
                                className="truncate font-medium"
                                title={displayTask.subject || phaseTask.task}
                              >
                                {displayTask.subject || phaseTask.task}
                              </span>
                            </div>
                            <div className="col-span-1 text-center">
                              <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(displayTask.status || 'Open')}`}>
                                {displayTask.status || 'Open'}
                              </span>
                            </div>
                            <div className="col-span-1 text-center">
                              {displayTask.priority && (
                                <span className={`px-1 py-1 text-xs font-semibold rounded-full ${getPriorityColor(displayTask.priority)}`}>
                                  {displayTask.priority}
                                </span>
                              )}
                            </div>
                            <div className="col-span-1 text-center">
                              <div className="flex items-center justify-center">
                                <div className="w-10 bg-gray-200 rounded-full h-1.5">
                                  <div
                                    className="bg-green-600 h-1.5 rounded-full transition-all duration-300"
                                    style={{ width: `${displayTask.progress || 0}%` }}
                                  ></div>
                                </div>
                                <span className="ml-1 text-xs text-gray-600">
                                  {displayTask.progress || 0}%
                                </span>
                              </div>
                            </div>
                            <div className="col-span-2 text-center text-sm text-gray-600">
                              {getTaskAssignee(phaseTask.task) || '-'}
                            </div>
                            <div className="col-span-1 text-center text-sm text-gray-600">
                              {displayTask.exp_start_date || phaseTask.start_date || '-'}
                            </div>
                            <div className="col-span-1 text-center text-sm text-gray-600">
                              {displayTask.exp_end_date || phaseTask.end_date || '-'}
                            </div>
                          </div>

                          {/* Subtasks for this phase task */}
                          {isTaskExpanded && hasSubtasks && (
                            <div className="bg-yellow-50/20">
                              {taskSubtasks.map((subtask: any, subIndex: number) => (
                                <div
                                  key={`subtask-${subIndex}`}
                                  className="grid grid-cols-12 gap-3 py-2 px-16 border-b border-yellow-100 items-center hover:bg-yellow-100 cursor-pointer group transition-colors"
                                  onDoubleClick={() => {
                                    if (onViewSubTaskDetails) {
                                      onViewSubTaskDetails(subtask);
                                    }
                                  }}
                                >
                                  <div
                                    className="col-span-5 text-gray-700 text-sm truncate pl-9 group-hover:text-gray-900 font-medium transition-colors"
                                    title={subtask.subject}
                                  >
                                    {subtask.subject}
                                  </div>
                                  <div className="col-span-1 text-center">
                                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(subtask.status || 'Open')}`}>
                                      {subtask.status || 'Open'}
                                    </span>
                                  </div>
                                  <div className="col-span-1 text-center">
                                    {subtask.priority && (
                                      <span className={`px-1 py-1 text-xs font-semibold rounded-full ${getPriorityColor(subtask.priority)}`}>
                                        {subtask.priority}
                                      </span>
                                    )}
                                  </div>
                                  <div className="col-span-1 text-center">
                                    <div className="flex items-center justify-center">
                                      <div className="w-8 bg-gray-200 rounded-full h-1">
                                        <div
                                          className="bg-yellow-600 h-1 rounded-full transition-all duration-300"
                                          style={{ width: `${subtask.progress || 0}%` }}
                                        ></div>
                                      </div>
                                      <span className="ml-1 text-xs text-gray-600">
                                        {subtask.progress || 0}%
                                      </span>
                                    </div>
                                  </div>
                                  <div className="col-span-2 text-center text-sm text-gray-600">
                                    {getSubtaskAssignee(subtask.name) || '-'}
                                  </div>
                                  <div className="col-span-1 text-center text-sm text-gray-600">
                                    {subtask.start_date || '-'}
                                  </div>
                                  <div className="col-span-1 text-center text-sm text-gray-600">
                                    {subtask.end_date || '-'}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {projectPhases.length === 0 && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <div className="max-w-md mx-auto">
            <div className="text-gray-400 text-6xl mb-4">📋</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No phases yet</h3>
            <p className="text-gray-600 mb-6">Start organizing your project by creating phases.</p>
            <Button onClick={() => setIsCreatePhaseModalOpen(true)}>Create First Phase</Button>
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-gray-200">
        <div className="bg-blue-50 p-4 rounded-lg">
          <div className="text-2xl font-bold text-blue-600">{projectPhases.length}</div>
          <div className="text-sm text-blue-600">Total Phases</div>
        </div>
        <div className="bg-green-50 p-4 rounded-lg">
          <div className="text-2xl font-bold text-green-600">
            {projectPhases.reduce((acc, phase) => acc + (phase.tasks?.length || 0), 0)}
          </div>
          <div className="text-sm text-green-600">Total Phase Tasks</div>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg">
          <div className="text-2xl font-bold text-purple-600">
            {subtasks?.length || 0}
          </div>
          <div className="text-sm text-purple-600">Total Subtasks</div>
        </div>
      </div>
      {/* Create Task Modal */}
      <CreateTask
        isOpen={isCreateTaskModalOpen}
        onClose={() => setIsCreateTaskModalOpen(false)}
        projectName={projectName}
        onSuccess={async () => {
          // Refresh all data after task creation
          await mutatePhases(); // Refresh phases data
          await mutateTasks();   // Refresh tasks data
          await mutateSubtasks(); // Refresh subtasks data
        }}
      />

      {/* Create Project Phase Modal */}
      <CreateProjectPhase
        isOpen={isCreatePhaseModalOpen}
        onClose={() => setIsCreatePhaseModalOpen(false)}
        projectName={projectName}
        onSuccess={() => {
          mutatePhases(); // Refresh phases data
          mutateTasks(); // Refresh tasks data
          mutateSubtasks(); // Refresh subtasks data
        }}
      />
    </div>
  );
};
