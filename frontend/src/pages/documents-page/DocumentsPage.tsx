import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { 
  FileText, Users, FolderOpen, CheckSquare, 
  User, ChevronDown, ChevronUp, Image, ExternalLink, Folder 
} from 'lucide-react';
import { useFrappeGetDocList, useFrappeAuth, useFrappeGetDoc } from 'frappe-react-sdk';
import { FileAttachments } from '@/components/FileAttachments';
import { PhaseDocuments } from '@/components/PhaseDocuments';
import type { Team } from '@/types/Todo/Team';
import type { team_member } from '@/types/Todo/team_member';
import type { Project } from '@/types/Projects/Project';
import type { Phase } from '@/types';
import type { Task } from '@/types';
import type { SubTask } from '@/types/Todo/SubTask';
import { mockProjectDocuments } from '@/data/mockProjectDocuments';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useUserProjects } from '@/services';
import {
  TemplateProjectTable,
  NavigationBreadcrumb,
  SearchAndFilters,
  SummaryStatistics
} from './components';
import { FormsDialog } from './components/FileTemplateDialog';
interface FileAttachment {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  is_private: number;
  folder: string;
  is_folder: number;
  attached_to_doctype: string;
  attached_to_name: string;
  creation: string;
  owner: string;
  modified: string;
}

// Remove this interface since we're using the proper type from definitions

interface BreadcrumbItem {
  id: string;
  name: string;
  type: 'team' | 'project' | 'phase' | 'task';
}

type ViewType = 'teams' | 'projects' | 'phases' | 'tasks' | 'files' | 'project-detail';

export const DocumentsPage: React.FC = () => {
  // Get current user first to determine initial view
  const { currentUser } = useFrappeAuth();

  // Get current user roles and check permissions
  const { hasProjectsManager, isAdministrator } = useUserRoles();

  // Determine user role for documents
  const isProjectManager = currentUser === "Administrator" || isAdministrator || hasProjectsManager;
  
  // Get user's team leadership status
  const { data: leaderTeams } = useFrappeGetDocList<Team>('Team', {
    filters: [["teamlead", "=", currentUser || '']],
    fields: ['name', 'team'],
    limit: 0
  });
  const userLeaderTeams = leaderTeams?.map(team => team.name) || [];
  const isTeamLeader = userLeaderTeams.length > 0;
  
  // Determine initial view based on user role and saved preference
  const getInitialView = (): ViewType => {
    // Try to get saved view from localStorage first
    const savedView = localStorage.getItem('documents-page-view');
    if (savedView && (savedView === 'teams' || savedView === 'projects')) {
      // Validate that the user has permission to use the saved view
      if (savedView === 'teams' && (isProjectManager || isTeamLeader)) {
        return 'teams';
      }
      if (savedView === 'projects') {
        return 'projects';
      }
    }
    
    // Fallback to default based on role
    if (isProjectManager || isTeamLeader) return 'teams';
    return 'projects'; // Members start with projects view
  };
  
  const [currentView, setCurrentView] = useState<ViewType>(getInitialView());
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [documentStatuses, setDocumentStatuses] = useState<Record<string, string>>({});
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [phasesWithTasks, setPhasesWithTasks] = useState<any[]>([]);

  // Determine current user's document role
  const getCurrentUserDocumentRole = (): 'project-manager' | 'team-leader' | 'team-member' => {
    if (isProjectManager) return 'project-manager';
    if (userLeaderTeams.length > 0) return 'team-leader';
    return 'team-member';
  };
  
  const currentUserRole = getCurrentUserDocumentRole();

  // Helper function to update view and save to localStorage
  const updateCurrentView = useCallback((newView: ViewType) => {
    setCurrentView(newView);
    // Only save 'teams' or 'projects' views to localStorage (main tab selections)
    if (newView === 'teams' || newView === 'projects') {
      localStorage.setItem('documents-page-view', newView);
    }
  }, []);

  // Update view when user role data is loaded (to handle async data loading)
  useEffect(() => {
    const savedView = localStorage.getItem('documents-page-view');
    if (savedView && (savedView === 'teams' || savedView === 'projects')) {
      // Validate permissions and update view if needed
      if (savedView === 'teams' && (isProjectManager || isTeamLeader)) {
        setCurrentView('teams');
      } else if (savedView === 'projects') {
        setCurrentView('projects');
      } else if (savedView === 'teams' && !isProjectManager && !isTeamLeader) {
        // User saved 'teams' but no longer has permission, reset to 'projects'
        updateCurrentView('projects');
      }
    } else {
      // No saved preference - apply default based on role
      if (isProjectManager || isTeamLeader) {
        setCurrentView('teams');
      } else {
        setCurrentView('projects');
      }
    }
  }, [isProjectManager, isTeamLeader, updateCurrentView]);

  // Use centralized project service for member's projects (like ProjectsPage)
  const { data: userProjects = []} = useUserProjects();

  const canUploadFiles = useCallback((): boolean => {
    // All users (project-manager, team-leader, team-member) can upload files
    return currentUserRole === 'project-manager' || currentUserRole === 'team-leader' || currentUserRole === 'team-member';
  }, [currentUserRole]);

  // Helper function to get status colors and styles
  const getStatusStyles = (status: string) => {
    switch (status) {
      case 'approved':
        return { className: 'bg-green-50 text-green-800 border-green-200' };
      case 'pending':
        return { className: 'bg-yellow-50 text-yellow-800 border-yellow-200' };
      case 'draft':
        return { className: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'empty':
        return { className: 'bg-gray-50 text-gray-800 border-gray-200' };
      default:
        return { className: 'bg-gray-50 text-gray-800 border-gray-200' };
    }
  };

  // Data fetching - Fetch teams first, then team members based on team names
  const { data: teams } = useFrappeGetDocList<Team>('Team', {
    fields: ['name', 'team', 'department', 'teamlead'],
    limit: 0,
  });

  // Fetch team members using team names as filter (if teams are available)
  const teamNames = teams?.map(team => team.name) || [];
  const { data: teamMembersFromTable } = useFrappeGetDocList('team_member', {
    fields: ['name', 'parent', 'user', 'role'],
    filters: teamNames.length > 0 ? [['parent', 'in', teamNames]] : undefined,
    limit: 0,
  });
  
  // Also try the wildcard approach for teams
  const { data: teamsWithMembers } = useFrappeGetDocList<Team>('Team', {
    fields: ['*'], // Get all fields including child tables
    limit: 0,
  });

  // Try fetching individual team documents for the first team (as a test)
  const firstTeamName = teams?.[0]?.name;
  const { data: sampleTeamDoc } = useFrappeGetDoc<Team>('Team', firstTeamName, {
    enabled: !!firstTeamName
  });

  // Extract team members from multiple data sources
  const teamMembers = useMemo(() => {
    let allMembers: team_member[] = [];
    
    // Try filtered team_member table first
    if (teamMembersFromTable && teamMembersFromTable.length > 0) {
      allMembers = teamMembersFromTable.map(member => ({
        ...member,
        parent: member.parent || ''
      }));
      return allMembers;
    }
    
    // Try sample team document
    if (sampleTeamDoc && sampleTeamDoc.team_member && Array.isArray(sampleTeamDoc.team_member)) {
      sampleTeamDoc.team_member.forEach(member => {
        const memberWithParent = {
          ...member,
          parent: sampleTeamDoc.name
        };
        allMembers.push(memberWithParent);
      });
      
      if (allMembers.length > 0) {
        return allMembers;
      }
    }
    
    // Try teams with all fields
    if (teamsWithMembers && teamsWithMembers.length > 0) {
      teamsWithMembers.forEach(team => {
        if (team.team_member && Array.isArray(team.team_member)) {
          team.team_member.forEach(member => {
            const memberWithParent = {
              ...member,
              parent: team.name
            };
            allMembers.push(memberWithParent);
          });
        }
      });
      
      if (allMembers.length > 0) {
        return allMembers;
      }
    }
    
    // Fallback to basic teams
    if (teams && teams.length > 0) {
      teams.forEach(team => {
        if (team.team_member && Array.isArray(team.team_member)) {
          team.team_member.forEach(member => {
            const memberWithParent = {
              ...member,
              parent: team.name
            };
            allMembers.push(memberWithParent);
          });
        }
      });
    }
    
    return allMembers;
  }, [teams, teamMembersFromTable, teamsWithMembers, sampleTeamDoc]);


  // Comprehensive function to check if user has access to a team with enhanced role checking
  const hasTeamAccess = useCallback((teamName: string): boolean => {
    // Project Manager (Administrator or has Projects Manager role) has access to all teams
    if (isProjectManager) {
      return true;
    }
    
    // Check if user is not logged in
    if (!currentUser || currentUser === 'Guest') {
      return false;
    }
    
    // Check if user is a team leader of this team
    if (userLeaderTeams.includes(teamName)) {
      return true;
    }
    
    // Check if user is a member of the team
    const isMember = teamMembers?.some(member => 
      member.user === currentUser && member.parent === teamName
    );
    
    return !!isMember;
  }, [currentUser, teamMembers, isProjectManager, userLeaderTeams]);

  // Filter teams based on user role and permissions
  const filteredTeams = useMemo(() => {
    if (!teams || !currentUser) {
      return [];
    }
    
    // Project Manager can see all teams
    if (currentUserRole === 'project-manager') {
      return teams;
    }
    
    // Team Leaders and Members can only see teams they have access to
    const accessibleTeams = teams.filter(team => hasTeamAccess(team.name));
    return accessibleTeams;
  }, [teams, currentUser, hasTeamAccess, currentUserRole]);

  const { data: projects } = useFrappeGetDocList<Project>('Project', {
    fields: ['name', 'project_name', 'owner', 'team', 'project_template'],
    limit: 0,
    filters: selectedTeam ? [['team', '=', selectedTeam]] : undefined,
  });

  // Fetch project phases list first (similar to ProjectTaskManagement)
  const { data: phasesList,} = useFrappeGetDocList('project_phase', {
    fields: ['name', 'subject', 'status', 'priority', 'start_date', 'end_date', 'progress', 'details', 'costing'],
    filters: selectedProject ? [['project', '=', selectedProject]] : undefined,
    orderBy: { field: 'start_date', order: 'asc' },
    limit: 0
  });

  // Fetch tasks for the project
  const { data: tasks } = useFrappeGetDocList<Task>('Task', {
    fields: ['name', 'subject', 'project', 'progress', 'status',],
    filters: selectedProject ? [['project', '=', selectedProject]] : undefined,
    limit: 0
  });

  // Fetch subtasks for the project
  const { data: subTasks } = useFrappeGetDocList<SubTask>('SubTask', {
    fields: ['name', 'subject', 'task', 'status', 'start_date', 'end_date', 'description', 'assigned_to'],
    filters: [],
    limit: 0
  });

  const { data: fileAttachments} = useFrappeGetDocList<FileAttachment>('File', {
    fields: ['name', 'file_name', 'file_url', 'file_size',  'is_private', 'attached_to_doctype', 'attached_to_name', 'creation', 'owner', 'modified'],
    limit: 0,
  });

  // Fetch individual phase documents to get child table data (similar to ProjectTaskManagement)
  useEffect(() => {
    // Clear existing data when selectedProject changes
    if (!selectedProject) {
      setPhasesWithTasks([]);
      return;
    }

    if (phasesList && phasesList.length > 0) {
      const fetchPhasesWithTasks = async () => {
        // Clear old data immediately to prevent showing wrong phases
        setPhasesWithTasks([]);
        
        const results = [];
        for (const phase of phasesList) {
          try {
            // Use fetch to get full document with child tables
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
  }, [selectedProject, phasesList?.length, phasesList?.map(p => p.name).join(',')]);  // Include selectedProject in dependencies

  // Clear phases when selectedProject changes to null
  useEffect(() => {
    if (!selectedProject) {
      setPhasesWithTasks([]);
      setExpandedStages(new Set());
      setExpandedTasks(new Set());
    }
  }, [selectedProject]);

  // Helper functions
  const isProjectWithTemplate = useMemo(() => {
    const currentSelectedProject = projects?.find(p => p.name === selectedProject);
    const hasTemplate = currentSelectedProject?.project_template ? true : false;
     return hasTemplate;
  }, [projects, selectedProject]);

  // Get phase files for non-template projects
  const getPhaseFiles = (phase: any) => {
    if (!fileAttachments) return [];
    return fileAttachments.filter(file => 
      (file.attached_to_doctype === 'project_phase' || file.attached_to_doctype === 'Project Phase') && 
      file.attached_to_name === phase.name
    );
  };

  // Get tasks for a specific phase using phase.tasks (similar to ProjectTaskManagement)
  const getPhaseTasks = (phase: any) => { 
    if (!phase.tasks || !tasks) {
      return [];
    }
    // Get task names from phase.tasks
    const phaseTaskNames = phase.tasks.map((phaseTask: any) => phaseTask.task).filter(Boolean); 
    // Filter tasks based on task names in phase.tasks
    const filteredTasks = tasks.filter(task => phaseTaskNames.includes(task.name));    
    return filteredTasks;
  };

  // Get task files
  const getTaskFiles = (task: Task) => {
    if (!fileAttachments) return [];
    return fileAttachments.filter(file => 
      file.attached_to_doctype === 'Task' && 
      file.attached_to_name === task.name
    );
  };

  // Get task files filtered by owner for team members
  const getTaskFilesForUser = (task: Task) => {
    const allTaskFiles = getTaskFiles(task);
    if (currentUserRole === 'team-member' && currentUser) {
      return allTaskFiles.filter(file => file.owner === currentUser);
    }
    return allTaskFiles;
  };

  // Get subtasks for a task
  const getTaskSubTasks = (task: Task) => {
    if (!subTasks) return [];
    return subTasks.filter(subTask => subTask.task === task.name);
  };

  // Get subtask files
  const getSubTaskFiles = (subTask: SubTask) => {
    if (!fileAttachments) return [];
    return fileAttachments.filter(file => 
      file.attached_to_doctype === 'SubTask' && 
      file.attached_to_name === subTask.name
    );
  };

  // Get subtask files filtered by owner for team members
  const getSubTaskFilesForUser = (subTask: SubTask) => {
    const allSubTaskFiles = getSubTaskFiles(subTask);
    if (currentUserRole === 'team-member' && currentUser) {
      return allSubTaskFiles.filter(file => file.owner === currentUser);
    }
    return allSubTaskFiles;
  };

  // Navigation functions with enhanced security
  const navigateToProjects = (teamName: string, teamDisplayName: string) => {
    // Check if user has permission to access this team
    if (!hasTeamAccess(teamName)) {
      alert('Bạn không có quyền truy cập team này. Chỉ các thành viên của team mới có thể xem tài liệu.');
      return;
    }
    
    // Clear project-related data when switching teams
    setSelectedProject(null);
    setSelectedTask(null);
    setPhasesWithTasks([]);
    setExpandedStages(new Set());
    setExpandedTasks(new Set());
    
    setSelectedTeam(teamName);
    updateCurrentView('projects');
    setSearchTerm(''); // Clear search term when navigating
    setBreadcrumbs([
      { id: teamName, name: teamDisplayName, type: 'team' }
    ]);
  };

  const navigateToProjectDetail = (projectName: string, projectDisplayName: string) => {
    // For team members, check if they have access via userProjects (project_user table)
    if (currentUserRole === 'team-member') {
      const hasProjectAccess = userProjects?.some(p => p.name === projectName);
      if (!hasProjectAccess) {
        alert('Bạn không có quyền truy cập dự án này. Chỉ các thành viên được phân công vào dự án mới có thể xem tài liệu.');
        return;
      }
    } else {
      // For project managers and team leaders, use the old team-based logic
      const project = projects?.find(p => p.name === projectName);
      
      // Check if project exists
      if (!project) {
        alert('Dự án không tồn tại hoặc đã bị xóa.');
        return;
      }
      
      // Check if user has access to the project's team
      if (project.team && !hasTeamAccess(project.team)) {
        alert('Bạn không có quyền truy cập dự án này. Chỉ các thành viên của team có thể xem tài liệu dự án.');
        return;
      }
    }
    
    // Clear previous project data when switching projects
    setSelectedTask(null);
    setPhasesWithTasks([]);
    setExpandedStages(new Set());
    setExpandedTasks(new Set());
    
    setSelectedProject(projectName);
    setCurrentView('project-detail');
    setSearchTerm(''); // Clear search term when navigating
    setBreadcrumbs(prev => [...prev, { id: projectName, name: projectDisplayName, type: 'project' }]);
  };

  const toggleTaskExpansion = (taskKey: string) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskKey)) {
      newExpanded.delete(taskKey);
    } else {
      newExpanded.add(taskKey);
    }
    setExpandedTasks(newExpanded);
  };

  const goBack = () => {
    if (breadcrumbs.length === 0) return;
    
    const newBreadcrumbs = [...breadcrumbs];
    newBreadcrumbs.pop();
    setBreadcrumbs(newBreadcrumbs);
    setSearchTerm(''); // Clear search term when going back
    
    if (newBreadcrumbs.length === 0) {
      // For team members, go back to projects view instead of teams view
      const targetView = currentUserRole === 'team-member' ? 'projects' : 'teams';
      updateCurrentView(targetView);
      setSelectedTeam(null);
      setSelectedProject(null);
      setSelectedTask(null);
      setPhasesWithTasks([]);
      setExpandedStages(new Set());
      setExpandedTasks(new Set());
    } else if (newBreadcrumbs.length === 1) {
      updateCurrentView('projects');
      setSelectedProject(null);
      setSelectedTask(null);
      setPhasesWithTasks([]);
      setExpandedStages(new Set());
      setExpandedTasks(new Set());
    } else if (newBreadcrumbs.length === 2) {
      setCurrentView('project-detail');
      setSelectedTask(null);
    }
  };

  // Document management functions
  const updateDocumentStatus = (docId: string, status: string) => {
    // Only prevent team members from approving documents, but allow other status changes
    if (currentUserRole === 'team-member' && status === 'approved') {
      console.warn('Team members cannot approve documents');
      alert('Bạn không có quyền duyệt tài liệu. Chỉ Project Manager và Team Leader mới có thể duyệt.');
      return;
    }
    
    setDocumentStatuses(prev => ({
      ...prev,
      [docId]: status
    }));
  };

  const deleteDocument = (docId: string) => {
    // Implement delete logic
  };

  // Get phase document stats for template projects
  const getPhaseDocumentStats = (phase: Phase) => {
    if (isProjectWithTemplate) {
      // Template project - use mock document count
      const totalFiles = 15; // Mock count per phase
      const completedFiles = Math.floor(Math.random() * totalFiles);
      return { totalFiles, completedFiles };
    } else {
      // Non-template project - count real files
      const phaseFiles = getPhaseFiles(phase);
      return { totalFiles: phaseFiles.length, completedFiles: phaseFiles.length };
    }
  };

  // Color scheme for phases
  const colorSchemes = [
    {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      textColor: 'text-blue-900',
      iconColor: 'text-blue-600',
      progressBg: 'bg-blue-100',
      progressFill: 'bg-blue-500',
      uploadBg: 'bg-blue-600',
      uploadHover: 'hover:bg-blue-700'
    },
    {
      bg: 'bg-green-50',
      border: 'border-green-200',
      textColor: 'text-green-900',
      iconColor: 'text-green-600',
      progressBg: 'bg-green-100',
      progressFill: 'bg-green-500',
      uploadBg: 'bg-green-600',
      uploadHover: 'hover:bg-green-700'
    },
    {
      bg: 'bg-purple-50',
      border: 'border-purple-200',
      textColor: 'text-purple-900',
      iconColor: 'text-purple-600',
      progressBg: 'bg-purple-100',
      progressFill: 'bg-purple-500',
      uploadBg: 'bg-purple-600',
      uploadHover: 'hover:bg-purple-700'
    },
    {
      bg: 'bg-orange-50',
      border: 'border-orange-200',
      textColor: 'text-orange-900',
      iconColor: 'text-orange-600',
      progressBg: 'bg-orange-100',
      progressFill: 'bg-orange-500',
      uploadBg: 'bg-orange-600',
      uploadHover: 'hover:bg-orange-700'
    }
  ];

  // Mock documents for template projects
  const phaseDocuments = mockProjectDocuments;

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between">
          {/* Bên trái: Tiêu đề + User */}
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Quản lý Tài liệu</h1>
            {currentUser && currentUser !== "Guest" && (
              <div className="mt-2 text-sm text-gray-500">
                Đăng nhập với tài khoản:{" "}
                <span className="font-medium text-gray-700">{currentUser}</span>
                <span
                  className={`ml-2 inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                    currentUserRole === "project-manager"
                      ? "bg-red-100 text-red-800"
                      : currentUserRole === "team-leader"
                      ? "bg-green-100 text-green-800"
                      : "bg-blue-100 text-blue-800"
                  }`}
                >
                  {currentUserRole === "project-manager"
                    ? "Project Manager"
                    : currentUserRole === "team-leader"
                    ? "Team Leader"
                    : "Team Member"}
                </span>
              </div>
            )}
          </div>

          {/* Bên phải: Nút mở dialog */}
          <FormsDialog />
        </div>

        {/* Tab Navigation - only show when no breadcrumbs (i.e., at top level) */}
        {breadcrumbs.length === 0 && (
          <div className="mt-4 border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {/* Teams tab - only for project managers and team leaders */}
              {(currentUserRole === 'project-manager' || currentUserRole === 'team-leader') && (
                <button
                  onClick={() => {
                    updateCurrentView('teams');
                    setBreadcrumbs([]);
                    setSelectedTeam(null);
                    setSelectedProject(null);
                    setSearchTerm('');
                  }}
                  className={`py-2 px-1 border-b-2 font-medium text-sm ${
                    currentView === 'teams'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Users className="h-4 w-4 inline mr-2" />
                  Teams
                </button>
              )}
              
              {/* Projects tab - available for all users */}
              <button
                onClick={() => {
                  updateCurrentView('projects');
                  setBreadcrumbs([]);
                  setSelectedTeam(null);
                  setSelectedProject(null);
                  setSearchTerm('');
                }}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  currentView === 'projects'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <FolderOpen className="h-4 w-4 inline mr-2" />
                Projects
              </button>
            </nav>
          </div>
        )}
      </div>

      {/* Breadcrumb Navigation */}
      {breadcrumbs.length > 0 && (
        <NavigationBreadcrumb
          items={[
            // Only show Teams navigation for project managers and team leaders
            ...(currentUserRole !== 'team-member' 
              ? [{ label: 'Teams', onClick: () => { updateCurrentView('teams'); setBreadcrumbs([]); setSelectedTeam(null); setSelectedProject(null); setSearchTerm(''); } }]
              : [{ label: 'Projects', onClick: () => { updateCurrentView('projects'); setBreadcrumbs([]); setSelectedTeam(null); setSelectedProject(null); setSearchTerm(''); } }]
            ),
            ...breadcrumbs.map(item => ({ label: item.name }))
          ]}
          onBack={goBack}
        />
      )}

      {/* Search */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
        <SearchAndFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          placeholder={
            currentView === 'teams' ? 'Tìm kiếm team...' :
            currentView === 'projects' ? 'Tìm kiếm dự án...' :
            currentView === 'project-detail' ? 'Tìm kiếm giai đoạn...' :
            'Tìm kiếm...'
          }
          showUploadButton={currentView === 'project-detail' && canUploadFiles()}
          onUpload={() => {/* Implement upload logic */}}
        />
      </div>

      {/* Summary Statistics */}
      {currentView === 'teams' && currentUserRole !== 'team-member' && (
        <SummaryStatistics
          filters={[]}
        />
      )}

      {/* Main Content */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {/* Teams View - Only for project managers and team leaders */}
        {currentView === 'teams' && currentUserRole !== 'team-member' && (
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Danh sách Team</h2>
            
            {filteredTeams && filteredTeams.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredTeams
                  .filter(team => 
                    !searchTerm || (team.team || team.name).toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((team) => {                   
                    return (
                      <div 
                        key={team.name}
                        onClick={() => navigateToProjects(team.name, team.team || team.name)}
                        className="bg-gradient-to-br from-blue-50 to-indigo-100 border border-blue-200 rounded-lg p-4 cursor-pointer hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <h3 className="text-base font-semibold text-gray-900 mb-1">{team.team || team.name}</h3>
                            <div className="flex items-center gap-2 mb-2">
                              {team.department && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                  {team.department}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600">
                              Nhấn để xem tài liệu team
                            </p>
                          </div>
                          <Users className="h-5 w-5 text-blue-600 opacity-70" />
                        </div>                                    
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="text-center py-12">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {!currentUser || currentUser === 'Guest' ? 'Chưa đăng nhập' : 'Bạn không thuộc team nào'}
                </h3>
                <p className="text-gray-500">
                  {!currentUser || currentUser === 'Guest' 
                    ? 'Vui lòng đăng nhập để xem tài liệu team. Chỉ các thành viên của team mới có thể truy cập tài liệu.' 
                    : 'Liên hệ quản trị viên để được thêm vào team. Chỉ các thành viên được chỉ định mới có thể xem tài liệu team.'
                  }
                </p>
                {(!currentUser || currentUser === 'Guest') && (
                  <div className="mt-4">
                    <button 
                      onClick={() => window.location.href = '/login'}
                      className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Đăng nhập
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Projects View */}
        {currentView === 'projects' && (
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">
              {currentUserRole === 'team-member' 
                ? 'Dự án được phân công'
                : `Dự án của team ${breadcrumbs[0]?.name}`
              }
            </h2>
            
            {/* Show different project lists based on user role */}
            {currentUserRole === 'team-member' ? (
              // For members: show their assigned projects from userProjects
              userProjects && userProjects.length > 0 ? (
                <div className="space-y-2">
                  {userProjects
                    .filter(project => 
                      !searchTerm || project.project_name.toLowerCase().includes(searchTerm.toLowerCase())
                    )
                    .map((project) => (
                      <div 
                        key={project.name}
                        onClick={() => navigateToProjectDetail(project.name, project.project_name)}
                        className="border border-gray-200 rounded-lg p-4 cursor-pointer hover:bg-gray-50 transition-colors duration-200"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <FolderOpen className="h-5 w-5 text-green-600" />
                            <div>
                              <h3 className="text-lg font-semibold text-gray-900">{project.project_name}</h3>
                              <div className="flex items-center gap-4 text-sm text-gray-600">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  {project.project_template ? 'SCP' : 'Công việc'}
                                </span>
                                <span>Team: {project.team || 'N/A'}</span>
                                <div className="flex items-center gap-1">
                                  <User className="h-4 w-4" />
                                  <span>{project.owner}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                          <ChevronDown className="h-5 w-5 text-gray-400" />
                        </div>
                      </div>
                    ))
                  }
                </div>
              ) : (
                <div className="text-center py-12">
                  <FolderOpen className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">Bạn chưa được phân công vào dự án nào</p>
                </div>
              )
            ) : (
              // For project managers and team leaders: show team projects
              projects && projects.length > 0 ? (
                <div className="space-y-2">
                  {projects
                    .filter(project => project.team === selectedTeam) // Only show projects from selected team
                    .filter(project => 
                      !searchTerm || project.project_name.toLowerCase().includes(searchTerm.toLowerCase())
                    )
                    .map((project) => (
                      <div 
                        key={project.name}
                        onClick={() => navigateToProjectDetail(project.name, project.project_name)}
                        className="border border-gray-200 rounded-lg p-4 cursor-pointer hover:bg-gray-50 transition-colors duration-200"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <FolderOpen className="h-5 w-5 text-green-600" />
                            <div>
                              <h3 className="text-lg font-semibold text-gray-900">{project.project_name}</h3>
                              <div className="flex items-center gap-4 text-sm text-gray-600">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  {project.project_template ? 'SCP' : 'Công việc'}
                                </span>
                                <div className="flex items-center gap-1">
                                  <User className="h-4 w-4" />
                                  <span>{project.owner}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                          <ChevronDown className="h-5 w-5 text-gray-400" />
                        </div>
                      </div>
                    ))
                  }
                </div>
              ) : (
                <div className="text-center py-12">
                  <FolderOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Không có dự án nào</h3>
                  <p className="text-gray-500">
                    Team này chưa có dự án nào hoặc bạn không có quyền xem các dự án hiện có.
                    <br />Chỉ các thành viên của team mới có thể xem tài liệu dự án.
                  </p>
                </div>
              )
            )}
          </div>
        )}

        {/* Project Detail View */}
        {currentView === 'project-detail' && (
          <div className="p-6">
            {(() => {
              // Check if user has access to this project based on role
              let currentProject;
              let hasAccess = false;
              
              if (currentUserRole === 'team-member') {
                // For team members, check userProjects (from project_user table)
                currentProject = userProjects?.find(p => p.name === selectedProject);
                hasAccess = !!currentProject;
              } else {
                // For project managers and team leaders, use the old team-based logic
                currentProject = projects?.find(p => p.name === selectedProject);
                hasAccess = !!(currentProject && (!currentProject.team || hasTeamAccess(currentProject.team)));
              }
              
              if (!currentProject) {
                return (
                  <div className="text-center py-12">
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Không tìm thấy dự án</h3>
                    <p className="text-gray-500">Dự án không tồn tại hoặc đã bị xóa</p>
                  </div>
                );
              }
              
              // Check access permission
              if (!hasAccess) {
                return (
                  <div className="text-center py-12">
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Không có quyền truy cập</h3>
                    <p className="text-gray-500">
                      {currentUserRole === 'team-member' 
                        ? 'Bạn không có quyền xem tài liệu của dự án này. Chỉ các thành viên được phân công vào dự án mới có thể truy cập.'
                        : 'Bạn không có quyền xem tài liệu của dự án này. Chỉ các thành viên của team mới có thể truy cập.'
                      }
                    </p>
                  </div>
                );
              }
              
              return (
                <>
                  <h2 className="text-xl font-semibold text-gray-900 mb-6">
                    Tài liệu dự án: {breadcrumbs[1]?.name}
                  </h2>

                  {(phasesWithTasks || phasesList || []).length > 0 ? (
                    <div className="space-y-4">
                      {(phasesWithTasks || phasesList || [])
                        .filter((phase: any) => {
                          // Verify phase belongs to current project
                          if (phase.project && phase.project !== selectedProject) {
                            console.warn(`Phase ${phase.name} belongs to project ${phase.project}, but current project is ${selectedProject}`);
                            return false;
                          }
                          // Search filter
                          return !searchTerm || phase.subject?.toLowerCase().includes(searchTerm.toLowerCase());
                        })
                        .map((phase: any, index: number) => {
                    const colorScheme = colorSchemes[index % colorSchemes.length];
                    const phaseKey = `${phase.name}-${index}`;
                    // const { totalFiles, completedFiles } = getPhaseDocumentStats(phase);
                    getPhaseDocumentStats(phase); // Just call to avoid unused variable warning
                    return (
                      <div key={phase.name} className="border border-gray-200 rounded-lg overflow-hidden">
                        <button
                          onClick={() => {
                            const newExpanded = new Set(expandedStages);
                            if (newExpanded.has(phaseKey)) {
                              newExpanded.delete(phaseKey);
                            } else {
                              newExpanded.add(phaseKey);
                            }
                            setExpandedStages(newExpanded);
                          }}
                          className={`w-full px-6 py-4 ${colorScheme.bg} ${colorScheme.border} border-b flex items-center justify-between hover:${colorScheme.bg.replace('50', '100')} transition-colors`}
                        >
                          <div className="flex items-center gap-4">
                            <div className={`${colorScheme.iconColor} opacity-70`}>
                              <CheckSquare className="h-5 w-5" />
                            </div>
                            <div className="text-left">
                              <h3 className={`font-bold text-lg ${colorScheme.textColor}`}>{phase.subject}</h3>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-3">
                             <span className={`text-lg font-bold ${colorScheme.textColor}`}>
                              {phase.progress}% hoàn thành
                            </span>
                            {expandedStages.has(phaseKey) ? (
                              <ChevronUp className={`h-5 w-5 ${colorScheme.iconColor}`} />
                            ) : (
                              <ChevronDown className={`h-5 w-5 ${colorScheme.iconColor}`} />
                            )}
                          </div>
                        </button>
                        
                        {expandedStages.has(phaseKey) && (
                          <div className="border-t border-gray-200">
                            {/* Conditional rendering based on project template */}
                            {isProjectWithTemplate ? (
                              // Template project - show full table with mock documents
                              <div className="space-y-4">
                                <TemplateProjectTable
                                  phaseDocuments={phaseDocuments}
                                  searchTerm={searchTerm}
                                  documentStatuses={documentStatuses}
                                  colorScheme={colorScheme}
                                  getStatusStyles={getStatusStyles}
                                  updateDocumentStatus={updateDocumentStatus}
                                  deleteDocument={deleteDocument}
                                />
                                
                                {/* Tasks section for template projects */}
                                {(() => {
                                  const tasks = getPhaseTasks(phase);
                                  const tasksWithFiles = tasks.filter((task: any) => {
                                    const taskFiles = getTaskFilesForUser(task);
                                    // Check if task has files OR if any subtask has files
                                    if (taskFiles.length > 0) return true;
                                    
                                    const taskSubTasks = getTaskSubTasks(task);
                                    const hasSubTaskFiles = taskSubTasks.some((subTask) => {
                                      const subTaskFiles = getSubTaskFilesForUser(subTask);
                                      return subTaskFiles.length > 0;
                                    });
                                    return hasSubTaskFiles;
                                  });
                                  
                                  // Don't render the section if no tasks with files
                                  if (tasksWithFiles.length === 0) {
                                    return null;
                                  }
                                  
                                  return (
                                    <div className="border-t border-gray-200 pt-4">
                                      <h4 className="text-md font-semibold text-gray-900 mb-3 px-4 flex items-center gap-2">
                                        <CheckSquare className="h-4 w-4" />
                                        Tasks ({tasksWithFiles.length})
                                      </h4>
                                      {tasksWithFiles.length > 0 ? (
                                        <div className="space-y-2">
                                          {tasksWithFiles.map((task: any) => {
                                            const taskKey = `${task.name}-template`;
                                            return (
                                              <div key={task.name} className="border border-gray-200 rounded-lg overflow-hidden">
                                                <button
                                                  onClick={() => toggleTaskExpansion(taskKey)}
                                                  className="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 transition-colors flex items-center justify-between"
                                                >
                                                  <div className="flex-1">
                                                    <h5 className="font-medium text-gray-900">{task.subject || task.name}</h5>
                                                  </div>
                                                  <div className="flex items-center gap-2 ml-4">
                                                    {(() => {
                                                      const taskFiles = getTaskFilesForUser(task);
                                                      if (taskFiles.length > 0) {
                                                        return (
                                                          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                                                            {taskFiles.length} Documents
                                                          </span>
                                                        );
                                                      }
                                                      return null;
                                                    })()}
                                                    {expandedTasks.has(taskKey) ? (
                                                      <ChevronUp className="h-4 w-4 text-gray-400" />
                                                    ) : (
                                                      <ChevronDown className="h-4 w-4 text-gray-400" />
                                                    )}
                                                  </div>
                                                </button>
                                                
                                                {expandedTasks.has(taskKey) && (
                                                  <div className="border-t border-gray-200 p-4 space-y-4">
                                                    {/* Task Documents */}
                                                    <FileAttachments
                                                      doctype="Task"
                                                      docname={task.name}
                                                      title="Task Documents"
                                                      allowUpload={canUploadFiles()}
                                                      allowDelete={true}
                                                      filterByOwner={currentUserRole === 'team-member'}
                                                      className="border-0 p-0 bg-transparent"
                                                    />
                                                    
                                                    {/* SubTasks Section */}
                                                    {(() => {
                                                      const taskSubTasks = getTaskSubTasks(task);
                                                      const subTasksWithFiles = taskSubTasks.filter((subTask) => {
                                                        const subTaskFiles = getSubTaskFilesForUser(subTask);
                                                        return subTaskFiles.length > 0;
                                                      });
                                                      
                                                      if (subTasksWithFiles.length === 0) {
                                                        return null; // Don't show SubTask section if no subtasks with files
                                                      }
                                                      
                                                      return (
                                                        <div className="border-t border-gray-200 pt-4">
                                                          <h5 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                                            <CheckSquare className="h-3 w-3" />
                                                            SubTasks ({subTasksWithFiles.length})
                                                          </h5>
                                                          <div className="space-y-2">
                                                            {subTasksWithFiles.map((subTask) => {
                                                              const subTaskKey = `${subTask.name}-subtask`;
                                                              const subTaskFiles = getSubTaskFilesForUser(subTask);
                                                              
                                                              return (
                                                                <div key={subTask.name} className="border border-gray-200 rounded-lg overflow-hidden">
                                                                  <button
                                                                    onClick={() => toggleTaskExpansion(subTaskKey)}
                                                                    className="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 transition-colors flex items-center justify-between"
                                                                  >
                                                                    <div className="flex-1">
                                                                      <h6 className="font-medium text-gray-900 text-sm">{subTask.subject || subTask.name}</h6>
                                                                    </div>
                                                                    <div className="flex items-center gap-2 ml-4">
                                                                      {subTaskFiles.length > 0 ? (
                                                                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                                                                          {subTaskFiles.length} Documents
                                                                        </span>
                                                                      ) : null}
                                                                      {expandedTasks.has(subTaskKey) ? (
                                                                        <ChevronUp className="h-3 w-3 text-gray-400" />
                                                                      ) : (
                                                                        <ChevronDown className="h-3 w-3 text-gray-400" />
                                                                      )}
                                                                    </div>
                                                                  </button>
                                                                  
                                                                  {expandedTasks.has(subTaskKey) && (
                                                                    <div className="border-t border-gray-200 p-3">
                                                                      <FileAttachments
                                                                        doctype="SubTask"
                                                                        docname={subTask.name}
                                                                        title="SubTask Documents"
                                                                        allowUpload={canUploadFiles()}
                                                                        allowDelete={true}
                                                                        filterByOwner={currentUserRole === 'team-member'}
                                                                        className="border-0 p-0 bg-transparent"
                                                                      />
                                                                    </div>
                                                                  )}
                                                                </div>
                                                              );
                                                            })}
                                                          </div>
                                                        </div>
                                                      );
                                                    })()}
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      ) : (
                                        <div className="text-sm text-gray-500 italic">
                                          Không có tasks cho phase này
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            ) : (
                              // Non-template project - use PhaseDocuments component
                              <div className="space-y-4">
                                <PhaseDocuments
                                  phaseId={phase.name}
                                  className="border-0 p-0 bg-transparent"
                                />
                                
                                {/* Tasks section */}
                                {(() => {
                                  const tasks = getPhaseTasks(phase);
                                  const tasksWithFiles = tasks.filter((task: any) => {
                                    const taskFiles = getTaskFilesForUser(task);
                                    // Check if task has files OR if any subtask has files
                                    if (taskFiles.length > 0) return true;
                                    
                                    const taskSubTasks = getTaskSubTasks(task);
                                    const hasSubTaskFiles = taskSubTasks.some((subTask) => {
                                      const subTaskFiles = getSubTaskFilesForUser(subTask);
                                      return subTaskFiles.length > 0;
                                    });
                                    return hasSubTaskFiles;
                                  });
                                  
                                  // Don't render the section if no tasks with files
                                  if (tasksWithFiles.length === 0) {
                                    return null;
                                  }
                                  
                                  return (
                                    <div className="border-t border-gray-200 pt-4">
                                      <h4 className="text-md font-semibold text-gray-900 mb-3 px-4 flex items-center gap-2">
                                        <CheckSquare className="h-4 w-4" />
                                        Tasks ({tasksWithFiles.length})
                                      </h4>
                                      {tasksWithFiles.length > 0 ? (
                                        <div className="space-y-2">
                                          {tasksWithFiles.map((task: any) => {
                                            const taskKey = `${task.name}-nontemplate`;
                                            return (
                                              <div key={task.name} className="border border-gray-200 rounded-lg overflow-hidden">
                                                <button
                                                  onClick={() => toggleTaskExpansion(taskKey)}
                                                  className="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 transition-colors flex items-center justify-between"
                                                >
                                                  <div className="flex-1">
                                                    <h5 className="font-medium text-gray-900">{task.subject || task.name}</h5>
                                                    
                                                  </div>
                                                  <div className="flex items-center gap-2 ml-4">
                                                    {(() => {
                                                      const taskFiles = getTaskFilesForUser(task);
                                                      if (taskFiles.length > 0) {
                                                        return (
                                                          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                                                            {taskFiles.length} Documents
                                                          </span>
                                                        );
                                                      }
                                                      return null;
                                                    })()}
                                                    {expandedTasks.has(taskKey) ? (
                                                      <ChevronUp className="h-4 w-4 text-gray-400" />
                                                    ) : (
                                                      <ChevronDown className="h-4 w-4 text-gray-400" />
                                                    )}
                                                  </div>
                                                </button>
                                                
                                                {expandedTasks.has(taskKey) && (
                                                  <div className="border-t border-gray-200 p-4 space-y-4">
                                                    {/* Task Documents */}
                                                    <FileAttachments
                                                      doctype="Task"
                                                      docname={task.name}
                                                      title="Task Documents"
                                                      allowUpload={canUploadFiles()}
                                                      allowDelete={true}
                                                      filterByOwner={currentUserRole === 'team-member'}
                                                      className="border-0 p-0 bg-transparent"
                                                    />
                                                    
                                                    {/* SubTasks Section */}
                                                    {(() => {
                                                      const taskSubTasks = getTaskSubTasks(task);
                                                      const subTasksWithFiles = taskSubTasks.filter((subTask) => {
                                                        const subTaskFiles = getSubTaskFilesForUser(subTask);
                                                        return subTaskFiles.length > 0;
                                                      });
                                                      
                                                      if (subTasksWithFiles.length === 0) {
                                                        return null; // Don't show SubTask section if no subtasks with files
                                                      }
                                                      
                                                      return (
                                                        <div className="border-t border-gray-200 pt-4">
                                                          <h5 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                                            <CheckSquare className="h-3 w-3" />
                                                            SubTasks ({subTasksWithFiles.length})
                                                          </h5>
                                                          <div className="space-y-2">
                                                            {subTasksWithFiles.map((subTask) => {
                                                              const subTaskKey = `${subTask.name}-subtask`;
                                                              const subTaskFiles = getSubTaskFilesForUser(subTask);
                                                              
                                                              return (
                                                                <div key={subTask.name} className="border border-gray-200 rounded-lg overflow-hidden">
                                                                  <button
                                                                    onClick={() => toggleTaskExpansion(subTaskKey)}
                                                                    className="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 transition-colors flex items-center justify-between"
                                                                  >
                                                                    <div className="flex-1">
                                                                      <h6 className="font-medium text-gray-900 text-sm">{subTask.subject || subTask.name}</h6>
                                                                      
                                                                    </div>
                                                                    <div className="flex items-center gap-2 ml-4">
                                                                      {subTaskFiles.length > 0 ? (
                                                                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                                                                          {subTaskFiles.length} Documents
                                                                        </span>
                                                                      ) : null}
                                                                      {expandedTasks.has(subTaskKey) ? (
                                                                        <ChevronUp className="h-3 w-3 text-gray-400" />
                                                                      ) : (
                                                                        <ChevronDown className="h-3 w-3 text-gray-400" />
                                                                      )}
                                                                    </div>
                                                                  </button>
                                                                  
                                                                  {expandedTasks.has(subTaskKey) && (
                                                                    <div className="border-t border-gray-200 p-3">
                                                                      <FileAttachments
                                                                        doctype="SubTask"
                                                                        docname={subTask.name}
                                                                        title="SubTask Documents"
                                                                        allowUpload={canUploadFiles()}
                                                                        allowDelete={true}
                                                                        filterByOwner={currentUserRole === 'team-member'}
                                                                        className="border-0 p-0 bg-transparent"
                                                                      />
                                                                    </div>
                                                                  )}
                                                                </div>
                                                              );
                                                            })}
                                                          </div>
                                                        </div>
                                                      );
                                                    })()}
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      ) : (
                                        <div className="text-sm text-gray-500 italic">
                                          Không có tasks cho phase này
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="text-center py-12">
                <CheckSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Không có phase nào</h3>
                <p className="text-gray-500">Dự án này chưa có phase nào được tạo</p>
              </div>
            )}
                </>
              );
            })()}
          </div>
        )}
      </div>

      
    </div>
  );
};
