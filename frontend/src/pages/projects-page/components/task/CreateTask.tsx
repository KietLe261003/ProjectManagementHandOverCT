import React, { useState } from 'react';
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
import { CreateProjectPhase } from '../phase/CreateProjectPhase';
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
  }
}
interface CreateTaskProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  phaseId?: string;
  onSuccess?: () => void;
}

export const CreateTask: React.FC<CreateTaskProps> = ({
  isOpen,
  onClose,
  projectName,
  phaseId,
  onSuccess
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
    selectedPhase: phaseId || '', // Use passed phaseId or empty for selection
    team: '',
    approver: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreatePhaseModalOpen, setIsCreatePhaseModalOpen] = useState(false);

  const { createTaskWithPhase, isLoading } = useCreatePhaseTask();
  
  // Hook to create TaskTeam_Approver
  const { createDoc: createTaskTeamApprover } = useFrappeCreateDoc();
  
  // Fetch project users for assignment dropdown
  const { data: projectUsers, isLoading: usersLoading } = useProjectUsers(projectName);
  
  // Fetch teams for team selection
  const { data: teams, isLoading: teamsLoading, mutate: mutateTeams } = useFrappeGetDocList('Team', {
    fields: ['name', 'team', 'teamlead'],
    orderBy: { field: 'team', order: 'asc' }
  });

  // Fetch approver user info if available
  const { data: approverInfo, mutate: mutateApproverInfo } = useFrappeGetDoc('User', formData.approver || undefined, {
    fields: ['name', 'full_name', 'email'],
  });

  // Fetch project data to validate dates
  const { data: projectData, mutate: mutateProjectData } = useFrappeGetDoc('Project', projectName);

  // Create a comprehensive mutate function for all data
  const mutateAllData = async () => {
    try {
      await Promise.all([
        mutateTeams(),
        mutateProjectData(),
        formData.approver ? mutateApproverInfo() : Promise.resolve()
      ]);
    } catch (error) {
      console.error('Error refreshing data:', error);
    }
  };

  // Fetch project phases for selection
  const { data: projectPhases, isLoading: phasesLoading, mutate: mutatePhases } = useFrappeGetDocList('project_phase', {
    fields: ['name', 'subject', 'status', 'start_date', 'end_date'],
    filters: [['project', '=', projectName]],
    orderBy: { field: 'start_date', order: 'asc' },
    limit: 0 // Get all phases
  });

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

    if (!formData.selectedPhase) {
      newErrors.selectedPhase = 'Please select a phase for this task';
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
        project: projectName,
        expected_time: Number(formData.expected_time),
        task_weight: Number(formData.task_weight),
        // Only include date fields if they have values
        exp_start_date: formData.exp_start_date || undefined,
        exp_end_date: formData.exp_end_date || undefined,
        phaseId: formData.selectedPhase || phaseId, // Use selected phase or fallback to passed phaseId
        assign_to: formData.assign_to || undefined // Only include if not empty
      };


      // Use the service to create task with optional phase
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
      let successMessage = `Task "${formData.subject}" has been created successfully.`;
      if (result.todo && formData.assign_to) {
        successMessage += ` Task has been assigned to ${formData.assign_to}.`;
      }
      if (formData.team) {
        const approverDisplayName = approverInfo?.full_name || formData.approver;
        successMessage += ` Team "${formData.team}" has been assigned with approver "${approverDisplayName}".`;
      }
      
      toast.success("Task created successfully", {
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
      
      toast.error("Failed to create task", {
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
      selectedPhase: '',
      team: '',
      approver: ''
    });
    setErrors({});
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-2xl">📝</span>
            Create New Task
          </DialogTitle>
          <DialogDescription>
            Create a new task for project: <strong>{projectData?.project_name}</strong>
            {phaseId && (
              <>
                <br />
                <span className="text-blue-600">🔗 This task will be linked to the current phase</span>
              </>
            )}
            <br />
            <span className="text-gray-600">💡 Tasks must be assigned to a project phase and can optionally be assigned to a user</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-4">
            <div className='flex flex-col gap-4'>
              <Label>
                  Subject <span className="text-red-500">*</span>
              </Label>
              <Input
                id="subject"
                value={formData.subject}
                onChange={(e) => handleInputChange('subject', e.target.value)}
                placeholder="Enter subject..."
                className={errors.subject ? 'border-red-500' : ''}
              />
              {errors.subject && (
                <p className="text-sm text-red-600 mt-1">{errors.subject}</p>
              )}
            </div>

            

            <div className="grid grid-cols-2 gap-4">
              <div className='flex flex-col gap-4'>
                <Label htmlFor="priority">Priority</Label>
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

              <div className='flex flex-col gap-4'>
                <Label htmlFor="status">Status</Label>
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

            {/* Assign To Field */}
            <div className='flex flex-col gap-4'>
              <Label htmlFor="assign_to">Assign To</Label>
              <select
                id="assign_to"
                value={formData.assign_to}
                onChange={(e) => handleInputChange('assign_to', e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
            </div>

            {/* Phase Selection Field */}
            <div className='flex flex-col gap-4'>
              <Label htmlFor="selectedPhase">
                Project Phase <span className="text-red-500">*</span>
              </Label>
              <div className="flex flex-col items-center gap-2">
                {(!projectPhases || projectPhases.length === 0) && !phasesLoading ? (
                  <div className="flex h-10 w-full rounded-md border border-input bg-gray-50 px-3 py-2 text-sm text-gray-500 items-center">
                    No phases available for this project
                  </div>
                ) : (
                  <select
                    id="selectedPhase"
                    value={formData.selectedPhase}
                    onChange={(e) => handleInputChange('selectedPhase', e.target.value)}
                    className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${errors.selectedPhase ? 'border-red-500' : ''}`}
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
              {errors.selectedPhase && (
                <p className="text-sm text-red-600 mt-1">{errors.selectedPhase}</p>
              )}
              {phasesLoading && (
                <p className="text-sm text-gray-500">Loading phases...</p>
              )}
              {phaseId && (
                <p className="text-sm text-blue-600">
                  💡 Phase is pre-selected from current view
                </p>
              )}
            </div>
            {/* Team and Approver Fields */}
            <div className="grid grid-cols-2 gap-4">
              <div className='flex flex-col gap-4'>
                <Label htmlFor="team">Team</Label>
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
                  <p className="text-sm text-gray-500">Loading teams...</p>
                )}
              </div>

              <div className='flex flex-col gap-4'>
                <Label htmlFor="approver">Approver</Label>
                <Input
                  id="approver"
                  value={formData.approver ? (approverInfo?.full_name || formData.approver) : ''}
                  onChange={(e) => handleInputChange('approver', e.target.value)}
                  placeholder="Auto-filled from team lead"
                  readOnly
                  className="bg-gray-50"
                />
              </div>
            </div>

            {/* Date Fields */}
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

            <div className="space-y-2 [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:mb-1">
              <Label htmlFor="description">Description</Label>
              <CKEditor
                editor={ClassicEditor as any}
                data={formData.description}
                disabled={isSubmitting}
                onChange={(_, editor) => handleInputChange('description', editor.getData())}
                config={{
                  extraPlugins: [Base64UploadPlugin], 
                }}
              />
            </div>
          </div>

          {errors.submit && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">
              {errors.submit}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || isSubmitting}>
              {isLoading || isSubmitting ? 'Creating...' : 'Create Task'}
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
