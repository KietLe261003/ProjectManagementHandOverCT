import { useState, useMemo } from 'react';
import { useDashboardData } from '../services/dashboardDataService';

export const useProjectData = () => {
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [selectedTeam, setSelectedTeam] = useState<string>('all');
  
  // Use cached dashboard data service with lazy loading
  // Projects are always loaded, Tasks only load when project is selected
  const {
    projects: allProjects,
    tasks: allTasks,
    isLoading,
    mutateAll
  } = useDashboardData(selectedProject !== 'all' ? selectedProject : undefined);

  // Empty arrays for phases and timesheets (not needed for dashboard)
  const allPhases: any[] = [];

  const filteredData = useMemo(() => {
    let projects = allProjects;
    
    // Filter theo team
    if (selectedTeam !== 'all' && selectedTeam !== '') {
      projects = projects.filter(p => p.team === selectedTeam);
    }
    
    // Filter theo project ID (name field like PROJ-0001)
    if (selectedProject !== 'all' && selectedProject !== '') {
      projects = projects.filter(p => p.name === selectedProject);
    }
    
    const projectCodes = projects.map(p => p.name); // PROJ-0001, PROJ-0002, etc.
    
    return {
      filteredProjects: projects,
      filteredPhases: [],
      filteredTasks: allTasks.filter(t => {
        const taskProject = t.project || '';
        return projectCodes.includes(taskProject);
      }),
      filteredTimesheets: [],
    };
  }, [allProjects, allTasks, selectedProject, selectedTeam]);
  
  return {
    allProjects,
    allPhases,
    filteredData,
    selectedProject,
    selectedTeam,
    setSelectedProject,
    setSelectedTeam,
    isLoading,
    mutateAll, // Export để có thể refresh data khi cần
  };
};
