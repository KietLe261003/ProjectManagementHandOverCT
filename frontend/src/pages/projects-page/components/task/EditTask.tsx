import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { useFrappeGetDocList, useFrappeGetDoc, useFrappeAuth, useFrappeCreateDoc, useFrappeDeleteDoc } from 'frappe-react-sdk';
import { useProjectUsers } from '@/services/projectUsersService';
import { useUpdateTask, useTaskAssignment } from '@/services/taskService';
import { useManualProgressUpdate, useTaskStatusProgressUpdate } from '@/services/taskProgressService';
import { toast } from '@/utils/toastUtils';
import { useUserRoles } from '@/hooks/useUserRoles';
import { CreateProjectPhase } from '../phase/CreateProjectPhase';
import { Link } from 'react-router-dom';
import { CKEditor } from '@ckeditor/ckeditor5-react';
import ClassicEditor from '@ckeditor/ckeditor5-build-classic';

function Base64UploadPlugin(editor: any) {
  const fileRepository = editor.plugins.get('FileRepository');
  fileRepository.createUploadAdapter = (loader: any) => {
    return {
      upload: () =>
        loader.file.then(
          (file: File) =>
            new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve({ default: reader.result });
              reader.readAsDataURL(file);
            })
        ),
      abort: () => {}
    };
  };
}
interface EditTaskProps {
  task: any;
  projectName: string; // Added projectName
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  readOnlyPhaseAndAssignment?: boolean; // Make phase and assignment fields read-only
}

const EditTask: React.FC<EditTaskProps> = ({ task, projectName, isOpen, onClose, onSuccess, readOnlyPhaseAndAssignment = false }) => {
  const { updateTask, isLoading: updateLoading, error: updateError } = useUpdateTask();
  const { assignTask, unassignTask } = useTaskAssignment();
  const { updateTaskProgress } = useManualProgressUpdate();
  const { updateTaskProgressByStatus } = useTaskStatusProgressUpdate();
  const { currentUser } = useFrappeAuth();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Fetch project users for assignment dropdown
  const { data: projectUsers, isLoading: usersLoading } = useProjectUsers(projectName);
  
  // Create a comprehensive mutate function for all data
  const mutateAllData = async () => {
    try {
      await Promise.all([
        mutateTaskTeamApprover(),
        mutateExistingToDos(),
        mutateSubtasks(),
        mutateProjectData(),
        mutateTeams(),
        formData.approver ? mutateApproverInfo() : Promise.resolve()
      ]);
    } catch (error) {
      console.error('Error refreshing data:', error);
    }
  };
  
  // Fetch teams for team selection
  const { data: teams, isLoading: teamsLoading, mutate: mutateTeams } = useFrappeGetDocList('Team', {
    fields: ['name', 'team', 'teamlead'],
    orderBy: { field: 'team', order: 'asc' }
  });
  
  // Fetch existing TaskTeam_Approver for this task
  const { data: existingTaskTeamApprover, mutate: mutateTaskTeamApprover } = useFrappeGetDocList('TaskTeam_Approver', {
    fields: ['name', 'task', 'team', 'approver'],
    filters: [['task', '=', task?.name || '']],
    limit: 1
  });
  
  // Hooks for managing TaskTeam_Approver
  const { createDoc: createTaskTeamApprover } = useFrappeCreateDoc();
  const { deleteDoc: deleteTaskTeamApprover } = useFrappeDeleteDoc();
  // Fetch project data to validate dates
  // console.log(projectName);
  // console.log("#-------------------------------------------------------#");
  const { data: projectData, mutate: mutateProjectData } = useFrappeGetDoc('Project', projectName);
  // console.log(projectData);
  const {roles}=useUserRoles();
  const hasProjectManager = roles.includes('Projects Manager') 
  || roles.includes('Administrator') || roles.includes("Project Manager");
  // Get project users for permission checking
  const projectUsersData = projectData?.users || [];
  
  // Fetch current ToDo assignments for this task
  const { data: existingToDos, mutate: mutateExistingToDos } = useFrappeGetDocList('ToDo', {
    fields: ['name', 'allocated_to'],
    filters: [['reference_type', '=', 'Task'], ['reference_name', '=', task?.name || '']],
  });

  // Get current assignment
  const currentAssignment = existingToDos?.[0]?.allocated_to || '';

  // Fetch assigned user info for read-only display
  const { data: assignedUserData } = useFrappeGetDocList('User', {
    fields: ['name', 'full_name', 'email'],
    filters: [['name', '=', currentAssignment || '__no_user__']],
    limit: 1
  });
  const assignedUserInfo = assignedUserData?.[0];
  
  // Fetch subtasks to check if task has subtasks
  const { data: subtasks, mutate: mutateSubtasks } = useFrappeGetDocList('SubTask', {
    fields: ['name'],
    filters: [['task', '=', task?.name || '']],
    limit: 1
  });

  // Fetch project phases for selection
  const { data: projectPhases, isLoading: phasesLoading, mutate: mutatePhases } = useFrappeGetDocList('project_phase', {
    fields: ['name', 'subject', 'status', 'start_date', 'end_date'],
    filters: [['project', '=', projectName]],
    orderBy: { field: 'start_date', order: 'asc' },
    limit: 0 // Get all phases
  });

  // State to track current phase of the task
  const [currentTaskPhase, setCurrentTaskPhase] = useState('');

  // Effect to find current phase of the task by checking each phase's tasks child table
  useEffect(() => {
    const findTaskCurrentPhase = async () => {
      if (!task?.name || !projectPhases || projectPhases.length === 0) {
        setCurrentTaskPhase('');
        return;
      }

      try {
        // Check each phase to find which one contains our task
        for (const phase of projectPhases) {
          try {
            const response = await fetch(`/api/resource/project_phase/${phase.name}`);
            if (response.ok) {
              const phaseData = await response.json();
              const phaseTasks = phaseData?.data?.tasks || [];
              
              // Check if this phase contains our task
              const taskFound = phaseTasks.find((phaseTask: any) => phaseTask.task === task.name);
              if (taskFound) {
                setCurrentTaskPhase(phase.name);
                return;
              }
            }
          } catch (error) {
            console.error(`Could not fetch phase ${phase.name}:`, error);
          }
        }
        
        // If task not found in any phase, set to empty
        setCurrentTaskPhase('');
      } catch (error) {
        console.error('Error finding task phase:', error);
        setCurrentTaskPhase('');
      }
    };

    findTaskCurrentPhase();
  }, [task?.name, projectPhases]);

  // Check if current user can change task status to Completed
  const canMarkAsCompleted = () => {
    // Administrator can always mark as completed
    if (currentUser === 'Administrator') {
      return true;
    }

    // Project owner can mark as completed
    if (projectData?.owner === currentUser) {
      return true;
    }

    // Check if user is Project Manager
    const currentUserInProject = projectUsersData.find((user: any) => user.user === currentUser);
    if (currentUserInProject?.project_status === 'Project Manager') {
      return true;
    }

    // Check if user is Projects Manager (another status in project users)
    if (currentUserInProject?.project_status === 'Projects Manager') {
      return true;
    }

    // Check if user has Projects Manager or Project Manager role
    if (hasProjectManager) {
      return true;
    }

    return false;
  };
  
  const [formData, setFormData] = useState({
    subject: '',
    status: 'Open',
    priority: 'Medium',
    exp_start_date: '',
    exp_end_date: '',
    progress: 0,
    description: '',
    assign_to: '', // Added assign_to field
    selectedPhase: '', // Added phase selection field
    team: '',
    approver: ''
  });

  // State để track task có subtasks hay không
  const [hasSubtasks, setHasSubtasks] = useState(false);

  // Fetch approver user info if available
  const { data: approverInfo, mutate: mutateApproverInfo } = useFrappeGetDoc('User', formData.approver || undefined, {
    fields: ['name', 'full_name', 'email'],
  });
  const [isCreatePhaseModalOpen, setIsCreatePhaseModalOpen] = useState(false);

  // Track if form has been initialized to prevent resetting while editing
  const [isFormInitialized, setIsFormInitialized] = useState(false);

  // Update form data when task changes (only on initial load or when modal opens)
  useEffect(() => {
    if (task && isOpen && !isFormInitialized) {
      // Find current assignment from existing ToDos
      const currentAssignment = existingToDos?.[0]?.allocated_to || '';
      
      // Get current team and approver from TaskTeam_Approver
      const currentTaskTeam = existingTaskTeamApprover?.[0];
      
      // Ensure description is always a string, never null or undefined
      const cleanDescription = task.description || '';
      
      setFormData({
        subject: task.subject || '',
        status: task.status || 'Open',
        priority: task.priority || 'Medium',
        exp_start_date: task.exp_start_date ? task.exp_start_date.split(' ')[0] : '',
        exp_end_date: task.exp_end_date ? task.exp_end_date.split(' ')[0] : '',
        progress: task.progress || 0,
        description: cleanDescription,
        assign_to: currentAssignment,
        team: currentTaskTeam?.team || '',
        approver: currentTaskTeam?.approver || '',
        selectedPhase: currentTaskPhase, // Use currentTaskPhase instead
      });
      
      setIsFormInitialized(true);
    }
    
    // Reset initialization flag when modal closes
    if (!isOpen) {
      setIsFormInitialized(false);
    }
  }, [task, existingToDos, existingTaskTeamApprover, currentTaskPhase, isOpen, isFormInitialized]); // Updated dependency

  // Check if task has subtasks when subtasks data changes
  useEffect(() => {
    setHasSubtasks(!!(subtasks && subtasks.length > 0));
  }, [subtasks]);

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Special handler for team selection with auto-approver population
  const handleTeamChange = async (teamName: string) => {
    const selectedTeam = teams?.find(team => team.team === teamName);
    
    setFormData(prev => ({
      ...prev,
      team: teamName,
      approver: selectedTeam?.teamlead || ''
    }));

    // Refresh approver info if available
    if (selectedTeam?.teamlead) {
      setTimeout(() => mutateApproverInfo(), 100);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!task) return;

    // Check if user is trying to set status to Completed without permission
    if (formData.status === 'Completed' && !canMarkAsCompleted()) {
      toast.error("Permission denied", {
        description: "You don't have permission to mark this task as Completed. Only Project Owner, Project Manager, or Administrator can do this.",
      });
      return;
    }

    // Validate date fields
    if (formData.exp_start_date && formData.exp_end_date) {
      const startDate = new Date(formData.exp_start_date);
      const endDate = new Date(formData.exp_end_date);
      
      if (endDate < startDate) {
        toast.error('End date cannot be earlier than start date');
        return;
      }
    }

    // Validate against project end date
    if (formData.exp_end_date && projectData?.expected_end_date) {
      const taskEndDate = new Date(formData.exp_end_date);
      const projectEndDate = new Date(projectData.expected_end_date);
      
      if (taskEndDate > projectEndDate) {
        toast.error(`Task end date cannot be after project end date (${projectData.expected_end_date})`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      // Determine what type of progress update to use
      const isProgressManuallyChanged = formData.progress !== (task.progress || 0);
      const isStatusChanged = formData.status !== task.status;
      
      // Always update the basic task data first (including description)
      await updateTask(task.name, formData);
      
      // Then handle special progress logic if needed
      if (hasSubtasks && isProgressManuallyChanged) {
        // Validate progress update (only assignee can manually change progress)
        await updateTaskProgress(task.name, formData.progress);
      }
      else if (isStatusChanged && (formData.status === 'Completed' || formData.status === 'Cancelled')) {
        // Update progress based on status
        await updateTaskProgressByStatus(task.name, formData.status);
      }

      // Handle assignment changes only if not read-only
      if (!readOnlyPhaseAndAssignment) {
        const previousAssignment = currentAssignment;
        const newAssignment = formData.assign_to;

        if (previousAssignment !== newAssignment) {
          // Remove old assignment if exists
          if (previousAssignment && existingToDos?.[0]) {
            try {
              await unassignTask(existingToDos[0].name);
            } catch (deleteError) {
              console.error('Error deleting old ToDo:', deleteError);
            }
          }

          // Create new assignment if provided
          if (newAssignment) {
            try {
              await assignTask(task.name, formData.subject, newAssignment, formData.priority);
            } catch (createError) {
              console.error('Error creating new ToDo:', createError);
            }
          }
        }
      }

      // Handle TaskTeam_Approver changes
      const currentTaskTeam = existingTaskTeamApprover?.[0];
      const currentTeam = currentTaskTeam?.team || '';
      const currentApprover = currentTaskTeam?.approver || '';
      const newTeam = formData.team;
      const newApprover = formData.approver;

      if (currentTeam !== newTeam || currentApprover !== newApprover) {
        // Delete existing TaskTeam_Approver if exists
        if (currentTaskTeam) {
          try {
            await deleteTaskTeamApprover('TaskTeam_Approver', currentTaskTeam.name);
            await mutateTaskTeamApprover(); // Refresh data
          } catch (deleteError) {
            console.error('Error deleting TaskTeam_Approver:', deleteError);
          }
        }

        // Create new TaskTeam_Approver if team is provided
        if (newTeam && newApprover) {
          try {
            await createTaskTeamApprover('TaskTeam_Approver', {
              task: task.name,
              team: newTeam,
              approver: newApprover
            });
            await mutateTaskTeamApprover(); // Refresh data
          } catch (createError) {
            console.error('Error creating TaskTeam_Approver:', createError);
          }
        }
      }

      // Handle phase changes only if not read-only
      if (!readOnlyPhaseAndAssignment) {
        const newPhase = formData.selectedPhase;

        if (currentTaskPhase !== newPhase) {
          try {
            // Remove task from old phase by updating the parent project_phase document
            if (currentTaskPhase) {
              // Get the current phase document using fetch
              const currentPhaseResponse = await fetch(`/api/resource/project_phase/${currentTaskPhase}`);
              const currentPhaseData = await currentPhaseResponse.json();
              
              if (currentPhaseData?.data?.tasks) {
                // Filter out the current task from the tasks array
                const updatedTasks = currentPhaseData.data.tasks.filter(
                  (phaseTask: any) => phaseTask.task !== task.name
                );
                // Update the phase document with the filtered tasks using fetch
                await fetch(`/api/resource/project_phase/${currentTaskPhase}`, {
                  method: 'PUT',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    tasks: updatedTasks
                  })
                });
              }
            }

            // Add task to new phase by updating the parent document
            if (newPhase) {
              // Get the new phase document using fetch
              const newPhaseResponse = await fetch(`/api/resource/project_phase/${newPhase}`);
              const newPhaseData = await newPhaseResponse.json();
              const existingTasks = newPhaseData?.data?.tasks || [];
              
              // Add the new task to the existing tasks array
              const newPhaseTask = {
                task: task.name,
                subject: formData.subject,
                start_date: formData.exp_start_date || null,
                end_date: formData.exp_end_date || null,
                status: formData.status || 'Open'
              };
              
              // Update the phase document with the new task added using fetch
              await fetch(`/api/resource/project_phase/${newPhase}`, {
                method: 'PUT',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  tasks: [...existingTasks, newPhaseTask]
                })
              });
            }
          } catch (phaseError) {
            console.error('Error updating task phase:', phaseError);
            toast.error("Failed to update task phase", {
              description: "The task was updated but phase linking failed. Please try again.",
            });
          }
        }
      }
      
      // Show success message
      const teamApproverInfo = formData.team && formData.approver 
        ? ` with team "${formData.team}" and approver "${approverInfo?.full_name || formData.approver}"`
        : '';
        
      toast.success("Task updated successfully", {
        description: `Task "${formData.subject}" has been updated${teamApproverInfo}.`,
      });

      // Refresh all data after successful update
      await mutateAllData();
      
      // Reset initialization flag so form can be re-initialized next time
      setIsFormInitialized(false);
      
      if (onSuccess) {
        onSuccess();
      }
      
      onClose();
    } catch (err: any) {
      console.error('Error updating task:', err);
      
      // Show user-friendly error message
      let errorMessage = "Failed to update task";
      if (err?.message?.includes('modified')) {
        errorMessage = 'The task has been modified by someone else. Please close and reopen the task to get the latest version.';
      } else if (err?.message?.includes('permission')) {
        errorMessage = 'You do not have permission to update this task.';
      } else if (err?.message) {
        errorMessage = err.message;
      }
      
      toast.error("Failed to update task", {
        description: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    // Reset initialization flag so form can be re-initialized next time
    setIsFormInitialized(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm">
            <span>Edit Task</span>
            <span className="text-gray-500">
              Project Name:{" "}
              <Link
                to={`/projects/${projectName}`}
                className="font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                {projectData?.project_name || projectName}
              </Link>
            </span>
          </DialogTitle>
        </DialogHeader>
        {/* Loading overlay */}
        {isSubmitting && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-50 rounded-lg">
            <div className="flex flex-col items-center gap-3">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="text-sm text-gray-600">Updating task...</p>
            </div>
          </div>
        )}
        <form onSubmit={handleSubmit} className={`space-y-4${isSubmitting ? ' pointer-events-none' : ''}`}>
          {/* Subject */}
          <div className="space-y-2">
            <Label htmlFor="subject">Subject *</Label>
            <Input
              id="subject"
              value={formData.subject}
              onChange={(e) => handleInputChange('subject', e.target.value)}
              required
              placeholder="Enter task subject"
            />
          </div>

          {/* Status and Priority */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                value={formData.status}
                onChange={(e) => handleInputChange('status', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Open">Open</option>
                <option value="Working">Working</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Overdue">Overdue</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <select
                id="priority"
                value={formData.priority}
                onChange={(e) => handleInputChange('priority', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          {/* Assign To */}
          <div className="space-y-2">
            <Label htmlFor="assign_to">Assign To</Label>
            {readOnlyPhaseAndAssignment ? (
              // Read-only display - show assigned user's name
              <div className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-700">
                {assignedUserInfo 
                  ? `${assignedUserInfo.full_name || assignedUserInfo.name}${assignedUserInfo.email ? ` (${assignedUserInfo.email})` : ''}`
                  : currentAssignment || 'Chưa có người được giao'
                }
              </div>
            ) : (
              // Editable dropdown
              <>
                <select
                  id="assign_to"
                  value={formData.assign_to}
                  onChange={(e) => handleInputChange('assign_to', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={usersLoading}
                >
                  <option value="">Select user to assign (Optional)</option>
                  {projectUsers?.map((projectUser: any) => (
                    <option key={projectUser.user || projectUser.name} value={projectUser.user || projectUser.name}>
                      {projectUser.full_name || projectUser.name}
                      {projectUser.email && ` (${projectUser.email})`}
                    </option>
                  ))}
                </select>
                {usersLoading && (
                  <p className="text-sm text-gray-500">Loading users...</p>
                )}
                {!usersLoading && projectUsers && projectUsers.length > 10 && (
                  <p className="text-sm text-amber-600">
                    ⚠️ Showing all system users (project users not available)
                  </p>
                )}
                {existingToDos && existingToDos.length > 0 && (
                  <p className="text-sm text-blue-600">
                    💡 Changing assignment will update the ToDo automatically
                  </p>
                )}
              </>
            )}
          </div>

          {/* Team and Approver */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="team">Team</Label>
              <select
                id="team"
                value={formData.team}
                onChange={(e) => handleTeamChange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={teamsLoading}
              >
                <option value="">Select team (Optional)</option>
                {teams?.map((team: any) => (
                  <option key={team.name} value={team.name}>
                    {team.team_name || team.name}
                  </option>
                ))}
              </select>
              {teamsLoading && (
                <p className="text-sm text-gray-500">Loading teams...</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="approver">Approver</Label>
              <Input
                id="approver"
                value={formData.approver ? (approverInfo?.full_name || formData.approver) : ''}
                onChange={(e) => handleInputChange('approver', e.target.value)}
                placeholder="Auto-filled from team lead"
                readOnly
                className="bg-gray-50"
              />
              <p className="text-xs text-muted-foreground">
                Automatically set when team is selected
              </p>
            </div>
          </div>

          {/* Phase Selection Field */}
          <div className="space-y-2">
            <Label htmlFor="selectedPhase">
              Project Phase <span className="text-red-500">*</span>
            </Label>
            {readOnlyPhaseAndAssignment ? (
              // Read-only display - show phase name
              <div className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-700">
                {currentTaskPhase ? (
                  (() => {
                    const phase = projectPhases?.find((p: any) => p.name === currentTaskPhase);
                    return phase ? `${phase.subject}${phase.status ? ` (${phase.status})` : ''}` : currentTaskPhase;
                  })()
                ) : formData.selectedPhase ? (
                  (() => {
                    const phase = projectPhases?.find((p: any) => p.name === formData.selectedPhase);
                    return phase ? `${phase.subject}${phase.status ? ` (${phase.status})` : ''}` : formData.selectedPhase;
                  })()
                ) : 'Chưa có Phase'}
              </div>
            ) : (
              // Editable dropdown
              <div className="flex flex-col items-center gap-2">
                {(!projectPhases || projectPhases.length === 0) && !phasesLoading ? (
                  <div className="flex h-10 w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-500 items-center">
                    No phases available for this project
                  </div>
                ) : (
                  <select
                    id="selectedPhase"
                    value={formData.selectedPhase}
                    onChange={(e) => handleInputChange('selectedPhase', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={phasesLoading}
                  >
                    <option value="">Choose a phase...</option>
                    {projectPhases?.map((phase: any) => (
                      <option key={phase.name} value={phase.name}>
                        {phase.subject} {phase.status && `(${phase.status})`}
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsCreatePhaseModalOpen(true)}
                  className="whitespace-nowrap w-full"
                >
                  {(!projectPhases || projectPhases.length === 0) && !phasesLoading ? 'Create First Phase' : 'Create Other Phase'}
                </Button>
              </div>
            )}
            {phasesLoading && (
              <p className="text-sm text-gray-500">Loading phases...</p>
            )}
            {currentTaskPhase && (
              <p className="text-sm text-blue-600">
                💡 Task is currently linked to a phase
              </p>
            )}
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="exp_start_date">Expected Start Date</Label>
              <Input
                id="exp_start_date"
                type="date"
                value={formData.exp_start_date}
                onChange={(e) => handleInputChange('exp_start_date', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="exp_end_date">Expected End Date</Label>
              <Input
                id="exp_end_date"
                type="date"
                value={formData.exp_end_date}
                onChange={(e) => handleInputChange('exp_end_date', e.target.value)}
                max={projectData?.expected_end_date || undefined}
              />
              {projectData?.expected_end_date && (
                <p className="text-xs text-muted-foreground">
                  Must be before project end date: {projectData.expected_end_date}
                </p>
              )}
            </div>
          </div>

          {/* Progress */}
          <div className="space-y-2">
            <Label htmlFor="progress">Progress (%)</Label>
            <Input
              id="progress"
              type="number"
              min="0"
              max="100"
              value={formData.progress}
              onChange={(e) => handleInputChange('progress', parseInt(e.target.value) || 0)}
              placeholder="0"
              disabled={hasSubtasks}
            />
            {/* Progress Mode Information */}
            {hasSubtasks ? (
              <div className="text-sm text-blue-600 bg-blue-50 p-2 rounded">
                <strong>🔄 Smart Progress Mode:</strong>
                <ul className="mt-1 ml-4 list-disc text-xs">
                  <li>Progress is automatically calculated from subtasks</li>
                  <li>Only assignee can manually override progress</li>
                  <li>Project leaders can set progress via status changes</li>
                </ul>
              </div>
            ) : (
              <div className="text-sm text-green-600 bg-green-50 p-2 rounded">
                <strong>✏️ Manual Progress Mode:</strong>
                <span className="text-xs"> Progress can be updated manually by anyone with edit permission</span>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2 [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:mb-1">
            <Label htmlFor="description">Description</Label>
            <CKEditor
              editor={ClassicEditor as any}
              data={formData.description || ''}
              disabled={isSubmitting}
              onChange={(_, editor) => handleInputChange('description', editor.getData())}
              config={{
                extraPlugins: [Base64UploadPlugin], 
              }}
            />
          </div>

          {/* Error Display */}
          {updateError && (
            <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
              <p><strong>Error:</strong> {updateError.message || 'Failed to update task'}</p>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            <Button type="button" variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || updateLoading}>
              {isSubmitting || updateLoading 
                ? 'Updating...' 
                : 'Update Task'
              }
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>

      {/* Create Project Phase Modal */}
      <CreateProjectPhase
        isOpen={isCreatePhaseModalOpen}
        onClose={() => setIsCreatePhaseModalOpen(false)}
        projectName={projectName}
        onSuccess={async () => {
          // Close the create phase modal and refresh phases data
          setIsCreatePhaseModalOpen(false);
          // Refresh the phases list
          await mutatePhases();
        }}
      />
    </Dialog>
  );
};

export default EditTask;