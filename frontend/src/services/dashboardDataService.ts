import { useMemo } from 'react';
import { useFrappeGetDocList } from 'frappe-react-sdk';
import type { Project, Task } from '@/types';

/**
 * Dashboard Data Service - Lazy Loading Strategy
 * 
 * Strategy:
 * 1. Load Projects first (always cached)
 * 2. Only load Tasks when a specific project is selected
 * 3. No Phases or Timesheets loading (not needed for dashboard)
 */

// Hook to get all projects with caching
export const useDashboardProjects = () => {
  const { 
    data: projectsData, 
    isLoading,
    error,
    mutate
  } = useFrappeGetDocList<Project>('Project', {
    fields: ["*"],
    limit: 0
  }, undefined, {
    revalidateOnFocus: false,  // Don't refetch when window regains focus
    revalidateOnReconnect: true, // Refetch when reconnect
    dedupingInterval: 60000, // Cache for 60 seconds before allowing new request
  });

  const projects = useMemo(() => {
    return (projectsData || []).map(project => ({
      ...project,
      project_type: project.project_type || '', 
      customer: project.customer || '',
      company: project.company || '',
      department: project.department || '',
      team: project.team || '',
      expected_start_date: project.expected_start_date || '',
      expected_end_date: project.expected_end_date || '',
      actual_start_date: project.actual_start_date || '',
      actual_end_date: project.actual_end_date || null,
      percent_complete: project.percent_complete || 0,
      priority: project.priority || 'Medium',
      estimated_costing: project.estimated_costing || 0,
      total_billable_amount: project.total_billable_amount || 0,
      total_billed_amount: project.total_billed_amount || 0,
      gross_margin: project.gross_margin || 0,
      is_active: project.is_active ?? true
    }));
  }, [projectsData]);

  return {
    data: projects,
    isLoading,
    error,
    mutate
  };
};

// Hook to get tasks for a specific project (lazy loading)
// Only fetches when projectId is provided
// @param projectId - Project ID (name field like PROJ-0001), NOT project_name
export const useDashboardProjectTasks = (projectId?: string) => {
  const shouldFetch = !!projectId && projectId !== 'all';
  
  const { 
    data: tasksData, 
    isLoading,
    error,
    mutate
  } = useFrappeGetDocList<Task>(
    'Task',
    {
      fields: ["*"], 
      filters: projectId && projectId !== 'all' ? [['project', '=', projectId]] : [],
      limit: 0
    },
    shouldFetch ? undefined : null, // Null key = don't fetch
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: 60000,
    }
  );
  const tasks = useMemo(() => {
    if (!shouldFetch) return [];
    
    return (tasksData || []).map(task => ({
      ...task,
      project: task.project || '', 
      priority: task.priority || 'Medium', 
      type: task.type || '', 
      expected_time: task.expected_time || 0,
      actual_time: task.actual_time || 0,
      start_date: task.exp_start_date || '',
      end_date: task.exp_end_date || '',
      progress: task.progress || 0,
      is_group: task.is_group || false,
      parent_task_name: task.parent_task_name || null
    }));
  }, [tasksData, shouldFetch]);

  return {
    data: tasks,
    isLoading: shouldFetch ? isLoading : false,
    error: shouldFetch ? error : null,
    mutate
  };
};

// Simplified hook for dashboard - only loads projects initially
export const useDashboardData = (selectedProjectId?: string) => {
  const projects = useDashboardProjects();
  const tasks = useDashboardProjectTasks(selectedProjectId);

  const isLoading = projects.isLoading || tasks.isLoading;
  const hasError = projects.error || tasks.error;

  // Function to refresh data
  const mutateAll = async () => {
    await Promise.all([
      projects.mutate?.(),
      tasks.mutate?.()
    ]);
  };

  return {
    projects: projects.data,
    tasks: tasks.data,
    isLoading,
    error: hasError,
    mutateAll,
    mutateProjects: projects.mutate,
    mutateTasks: tasks.mutate
  };
};
