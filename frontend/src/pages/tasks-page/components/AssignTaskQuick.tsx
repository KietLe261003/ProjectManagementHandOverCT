import React, { useState, useEffect } from 'react';
import { useCreatePhaseTask } from '@/services/phaseTaskService';
import { useProjectUsers } from '@/services/projectUsersService';
import { useFrappeGetDoc, useFrappeGetDocList, useFrappeCreateDoc } from 'frappe-react-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/utils/toastUtils';

interface AssignTaskQuickProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  teamFilter?: string[] | null; // Optional filter to show only projects from specific teams
}

export const AssignTaskQuick: React.FC<AssignTaskQuickProps> = ({
  isOpen,
  onClose,
  onSuccess,
  teamFilter
}) => {
  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    priority: 'Medium',
    status: 'Open',
    type: 'Task',
    expected_time: 0,
    task_weight: 1,
    exp_start_date: '',
    exp_end_date: '',
    assign_to: '',
    selectedProject: '',
    selectedPhase: '',
    team: '',
    approver: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { createTaskWithPhase, isLoading } = useCreatePhaseTask();
  
  // Hook to create TaskTeam_Approver
  const { createDoc: createTaskTeamApprover } = useFrappeCreateDoc();
  
  // Fetch all projects for project selection (filtered by team if specified)
  const { data: projects, isLoading: projectsLoading } = useFrappeGetDocList('Project', {
    fields: ['name', 'project_name', 'expected_end_date', 'team'],
    filters: teamFilter && teamFilter.length > 0 ? [['team', 'in', teamFilter]] : [],
    orderBy: { field: 'project_name', order: 'asc' },
    limit: 0
  });

  // Fetch project users for assignment dropdown
  const { data: projectUsers, isLoading: usersLoading } = useProjectUsers(formData.selectedProject);
  
  // Fetch teams for team selection
  const { data: teams, isLoading: teamsLoading, mutate: mutateTeams } = useFrappeGetDocList('Team', {
    fields: ['name', 'team', 'teamlead'],
    orderBy: { field: 'team', order: 'asc' }
  });

  // Fetch approver user info if available
  const { data: approverInfo, mutate: mutateApproverInfo } = useFrappeGetDoc('User', formData.approver || undefined, {
    fields: ['name', 'full_name', 'email'],
  });

  // Fetch selected project data
  const { data: projectData, mutate: mutateProjectData } = useFrappeGetDoc('Project', formData.selectedProject || undefined);

  // Fetch project phases for selection based on selected project
  const { data: projectPhases, isLoading: phasesLoading, mutate: mutatePhases } = useFrappeGetDocList('project_phase', {
    fields: ['name', 'subject', 'status', 'start_date', 'end_date'],
    filters: formData.selectedProject ? [['project', '=', formData.selectedProject]] : [],
    orderBy: { field: 'start_date', order: 'asc' },
    limit: 0
  });

  // Create a comprehensive mutate function for all data
  const mutateAllData = async () => {
    try {
      await Promise.all([
        mutateTeams(),
        formData.selectedProject ? mutateProjectData() : Promise.resolve(),
        formData.approver ? mutateApproverInfo() : Promise.resolve(),
        formData.selectedProject ? mutatePhases() : Promise.resolve()
      ]);
    } catch (error) {
      console.error('Error refreshing data:', error);
    }
  };

  // Reset phases when project changes
  useEffect(() => {
    if (formData.selectedProject) {
      setFormData(prev => ({
        ...prev,
        selectedPhase: ''
      }));
    }
  }, [formData.selectedProject]);

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  // Special handler for team selection with auto-approver population
  const handleTeamChange = async (teamName: string) => {
    const selectedTeam = teams?.find(team => team.name === teamName);
    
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

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.subject.trim()) {
      newErrors.subject = 'Task subject is required';
    }

    if (!formData.selectedProject) {
      newErrors.selectedProject = 'Please select a project';
    }

    if (!formData.selectedPhase) {
      newErrors.selectedPhase = 'Please select a phase for this task';
    }

    if (!formData.assign_to) {
      newErrors.assign_to = 'Please assign this task to a user';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Prevent duplicate submissions
    if (isSubmitting) {
      return;
    }
    
    if (!validateForm()) {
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
      const taskData: any = {
        ...formData,
        project: formData.selectedProject,
        expected_time: Number(formData.expected_time),
        task_weight: Number(formData.task_weight),
        // Only include date fields if they have values
        exp_start_date: formData.exp_start_date || undefined,
        exp_end_date: formData.exp_end_date || undefined,
        phaseId: formData.selectedPhase,
        assign_to: formData.assign_to || undefined
      };

      // Use the service to create task with phase
      const result = await createTaskWithPhase(taskData);

      // Create TaskTeam_Approver record if team is selected
      if (formData.team && formData.approver && result.task) {
        try {
          await createTaskTeamApprover('TaskTeam_Approver', {
            task: result.task.name,
            team: formData.team,
            approver: formData.approver
          });
        } catch (teamApproverError) {
          console.error('Error creating TaskTeam_Approver:', teamApproverError);
          // Don't fail the whole operation if this fails
        }
      }

      // Show success message with assignment info
      let successMessage = `Task "${formData.subject}" has been created and assigned successfully.`;
      if (result.todo && formData.assign_to) {
        successMessage += ` Task has been assigned to ${formData.assign_to}.`;
      }
      if (formData.team) {
        const approverDisplayName = approverInfo?.full_name || formData.approver;
        successMessage += ` Team "${formData.team}" has been assigned with approver "${approverDisplayName}".`;
      }
      
      toast.success("Task assigned successfully", {
        description: successMessage,
      });

      // Refresh all data after successful creation
      await mutateAllData();

      // Reset form
      setFormData({
        subject: '',
        description: '',
        priority: 'Medium',
        status: 'Open',
        type: 'Task',
        expected_time: 0,
        task_weight: 1,
        exp_start_date: '',
        exp_end_date: '',
        assign_to: '',
        selectedProject: '',
        selectedPhase: '',
        team: '',
        approver: ''
      });
      setErrors({});
      
      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (error: any) {
      console.error('Error creating task:', error);
      
      let errorMessage = 'Failed to create task. Please try again.';
      
      // Handle specific validation errors from server
      if (error?.message) {
        if (error.message.includes('Expected End Date cannot be after Project')) {
          errorMessage = 'Task end date cannot be after the project end date. Please choose an earlier date.';
        } else if (error.message.includes('InvalidDates')) {
          errorMessage = 'Invalid date configuration. Please check your task dates.';
        } else {
          errorMessage = error.message;
        }
      }
      
      // Check if it's a server exception response
      if (error?.exception && typeof error.exception === 'string') {
        if (error.exception.includes('Expected End Date cannot be after Project')) {
          errorMessage = 'Task end date cannot be after the project end date. Please choose an earlier date.';
        }
      }
      
      toast.error("Failed to assign task", {
        description: errorMessage,
      });
      
      setErrors({ submit: errorMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setFormData({
      subject: '',
      description: '',
      priority: 'Medium',
      status: 'Open',
      type: 'Task',
      expected_time: 0,
      task_weight: 1,
      exp_start_date: '',
      exp_end_date: '',
      assign_to: '',
      selectedProject: '',
      selectedPhase: '',
      team: '',
      approver: ''
    });
    setErrors({});
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-xl">⚡</span>
            Giao task nhanh
          </DialogTitle>
          <DialogDescription>
            Tạo và giao task mới cho user
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3">
            {/* Project Selection Field */}
            <div className='flex flex-col gap-2'>
              <Label htmlFor="selectedProject" className="text-sm font-medium">
                Project <span className="text-red-500">*</span>
              </Label>
              <select
                id="selectedProject"
                value={formData.selectedProject}
                onChange={(e) => handleInputChange('selectedProject', e.target.value)}
                className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${errors.selectedProject ? 'border-red-500' : ''}`}
                disabled={projectsLoading}
              >
                <option value="">Select a project...</option>
                {projects?.map((project: any) => (
                  <option key={project.name} value={project.name}>
                    {project.project_name}
                  </option>
                ))}
              </select>
              {errors.selectedProject && (
                <p className="text-xs text-red-600">{errors.selectedProject}</p>
              )}
              {projectsLoading && (
                <p className="text-xs text-gray-500">Loading projects...</p>
              )}
            </div>

            {/* Phase Selection Field */}
            <div className='flex flex-col gap-2'>
              <Label htmlFor="selectedPhase" className="text-sm font-medium">
                Project Phase <span className="text-red-500">*</span>
              </Label>
              <select
                id="selectedPhase"
                value={formData.selectedPhase}
                onChange={(e) => handleInputChange('selectedPhase', e.target.value)}
                className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${errors.selectedPhase ? 'border-red-500' : ''}`}
                disabled={phasesLoading || !formData.selectedProject}
              >
                <option value="">
                  {!formData.selectedProject ? 'Select a project first...' : 'Choose a phase...'}
                </option>
                {projectPhases?.map((phase: any) => (
                  <option key={phase.name} value={phase.name}>
                    {phase.subject} {phase.status && `(${phase.status})`}
                  </option>
                ))}
              </select>
              {errors.selectedPhase && (
                <p className="text-xs text-red-600">{errors.selectedPhase}</p>
              )}
              {phasesLoading && formData.selectedProject && (
                <p className="text-xs text-gray-500">Loading phases...</p>
              )}
              {formData.selectedProject && projectPhases && projectPhases.length === 0 && !phasesLoading && (
                <p className="text-xs text-amber-600">
                  ⚠️ No phases available for this project.
                </p>
              )}
            </div>

            <div className='flex flex-col gap-2'>
              <Label className="text-sm font-medium">
                Subject <span className="text-red-500">*</span>
              </Label>
              <Input
                id="subject"
                value={formData.subject}
                onChange={(e) => handleInputChange('subject', e.target.value)}
                placeholder="Enter task subject..."
                className={errors.subject ? 'border-red-500' : ''}
              />
              {errors.subject && (
                <p className="text-xs text-red-600">{errors.subject}</p>
              )}
            </div>

            {/* Assign To Field */}
            <div className='flex flex-col gap-2'>
              <Label htmlFor="assign_to" className="text-sm font-medium">
                Assign To <span className="text-red-500">*</span>
              </Label>
              <select
                id="assign_to"
                value={formData.assign_to}
                onChange={(e) => handleInputChange('assign_to', e.target.value)}
                className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${errors.assign_to ? 'border-red-500' : ''}`}
                disabled={usersLoading || !formData.selectedProject}
              >
                <option value="">
                  {!formData.selectedProject ? 'Select a project first...' : 'Select user to assign...'}
                </option>
                {projectUsers?.map((projectUser: any) => (
                  <option key={projectUser.user || projectUser.name} value={projectUser.user || projectUser.name}>
                    {projectUser.full_name || projectUser.name} 
                    {projectUser.email && ` (${projectUser.email})`}
                  </option>
                ))}
              </select>
              {errors.assign_to && (
                <p className="text-xs text-red-600">{errors.assign_to}</p>
              )}
              {usersLoading && formData.selectedProject && (
                <p className="text-xs text-gray-500">Loading users...</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className='flex flex-col gap-2'>
                <Label htmlFor="priority" className="text-sm">Priority</Label>
                <select
                  id="priority"
                  value={formData.priority}
                  onChange={(e) => handleInputChange('priority', e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div className='flex flex-col gap-2'>
                <Label htmlFor="status" className="text-sm">Status</Label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) => handleInputChange('status', e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="Open">Open</option>
                  <option value="Working">Working</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Team and Approver Fields */}
            <div className="grid grid-cols-2 gap-3">
              <div className='flex flex-col gap-2'>
                <Label htmlFor="team" className="text-sm">Team</Label>
                <select
                  id="team"
                  value={formData.team}
                  onChange={(e) => handleTeamChange(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
                  <p className="text-xs text-gray-500">Loading teams...</p>
                )}
              </div>

              <div className='flex flex-col gap-2'>
                <Label htmlFor="approver" className="text-sm">Approver</Label>
                <Input
                  id="approver"
                  value={formData.approver ? (approverInfo?.full_name || formData.approver) : ''}
                  onChange={(e) => handleInputChange('approver', e.target.value)}
                  placeholder="Auto-filled from team lead"
                  readOnly
                  className="bg-gray-50 h-9"
                />
              </div>
            </div>

            {/* Date Fields */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="exp_start_date" className="text-sm">Expected Start Date</Label>
                <Input
                  id="exp_start_date"
                  type="date"
                  value={formData.exp_start_date}
                  onChange={(e) => handleInputChange('exp_start_date', e.target.value)}
                  className="h-9"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="exp_end_date" className="text-sm">Expected End Date</Label>
                <Input
                  id="exp_end_date"
                  type="date"
                  value={formData.exp_end_date}
                  onChange={(e) => handleInputChange('exp_end_date', e.target.value)}
                  max={projectData?.expected_end_date || undefined}
                  className="h-9"
                />
                {projectData?.expected_end_date && (
                  <p className="text-xs text-muted-foreground">
                    Must be before project end date: {projectData.expected_end_date}
                  </p>
                )}
              </div>
            </div>

            <div className='flex flex-col gap-2'>
              <Label htmlFor="description" className="text-sm">Description</Label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Enter task description..."
                rows={2}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
              />
            </div>
          </div>

          {errors.submit && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">
              {errors.submit}
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose} size="sm">
              Hủy
            </Button>
            <Button type="submit" disabled={isLoading || isSubmitting} size="sm">
              {isLoading || isSubmitting ? 'Đang giao...' : 'Giao task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};