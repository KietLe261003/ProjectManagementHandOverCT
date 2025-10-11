import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { useFrappeGetDocList } from 'frappe-react-sdk';
import { useProjectUsers } from '@/services/projectUsersService';
import { useUpdateSubTask, useSubTaskAssignment } from '@/services/subTaskService';
import { useTaskProgressCalculation } from '@/services/taskProgressService';
import { toast } from "sonner";
import { CKEditor } from '@ckeditor/ckeditor5-react';
import ClassicEditor from '@ckeditor/ckeditor5-build-classic';
import { Link } from 'react-router-dom';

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
interface EditSubTaskProps {
  subtask: any;
  projectName: string; // Added projectName
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  readOnlyAssignment?: boolean; // Make assignment field read-only
}

export const EditSubTask: React.FC<EditSubTaskProps> = ({ subtask, projectName, isOpen, onClose, onSuccess, readOnlyAssignment = false }) => {
  const { updateSubTask, isLoading: updateLoading, error: updateError } = useUpdateSubTask();
  const { assignSubTask, unassignSubTask } = useSubTaskAssignment();
  const { calculateAndUpdateTaskProgress } = useTaskProgressCalculation();
  
  // Fetch project users for assignment dropdown
  const { data: projectUsers, isLoading: usersLoading } = useProjectUsers(projectName);
  // Fetch current ToDo assignments for this subtask
  const { data: existingToDos, mutate: mutateExistingToDos } = useFrappeGetDocList('ToDo', {
    fields: ['name', 'allocated_to'],
    filters: [['reference_type', '=', 'SubTask'], ['reference_name', '=', subtask?.name || '']],
  });

  // Get current assignment
  const currentAssignment = existingToDos?.[0]?.allocated_to || '';

  // Fetch user info for read-only display
  const { data: assignedUserData } = useFrappeGetDocList('User', {
    fields: ['name', 'full_name', 'email'],
    filters: [['name', '=', currentAssignment || '__no_user__']], // Use placeholder if no assignment
    limit: 1
  });
  const assignedUserInfo = assignedUserData?.[0];
  
  const { data: projectData } = useFrappeGetDocList("Project", {
      fields: ["project_name"],
      filters: [["name", "=", projectName]],
      limit:1,
    });
  const projectSubject = projectData?.[0]?.project_name || '';

    const { data: taskData } = useFrappeGetDocList("Task", {
      fields: ["name", "subject"],
      filters: [["name", "=", subtask?.task || ""]],
      limit:1,
    });
  
  const [formData, setFormData] = useState({
    subject: '',
    status: 'Open',
    priority: 'Medium',
    progress: 0,
    start_date: '',
    end_date: '',
    description: '',
    assign_to: '', // Added assign_to field
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Update form data when subtask changes
  useEffect(() => {
    if (subtask) {
      setFormData({
        subject: subtask.subject || '',
        status: subtask.status || 'Open',
        priority: subtask.priority || 'Medium',
        start_date: subtask.start_date ? subtask.start_date.split(' ')[0] : '',
        end_date: subtask.end_date ? subtask.end_date.split(' ')[0] : '',
        progress: subtask.progress || 0,
        description: subtask.description || '',
        assign_to: currentAssignment, // Set current assignment
      });
    }
  }, [subtask, currentAssignment]);

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => {
      const newData = {
        ...prev,
        [field]: value
      };
      
      // Auto-set progress to 100% when status is changed to "Completed"
      if (field === 'status' && value === 'Completed') {
        newData.progress = 100;
      }
      
      return newData;
    });
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!subtask) return;

    // Validate dates
    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);
      
      if (startDate > endDate) {
        setErrors({ end_date: 'End date must be after or equal to start date' });
        toast.error("Invalid dates", {
          description: "Start date must be before or equal to end date.",
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      // Prepare subtask data (exclude assign_to as it's not a subtask field)
      const { assign_to, ...subTaskData } = formData;
      
      // Update subtask
      await updateSubTask(subtask.name, subTaskData);
      
      // Handle assignment changes only if not read-only
      if (!readOnlyAssignment) {
        const previousAssignment = currentAssignment;
        const newAssignment = assign_to;
        
        if (previousAssignment && previousAssignment !== newAssignment) {
          // Remove old assignment
          const oldToDo = existingToDos?.find(todo => todo.allocated_to === previousAssignment);
          if (oldToDo) {
            await unassignSubTask(oldToDo.name);
          }
        }
        
        if (newAssignment && newAssignment !== previousAssignment) {
          // Create new assignment
          await assignSubTask(subtask.name, newAssignment);
        }
      }
      
      // Update parent task progress if subtask status changed
      if (subtask.task && subTaskData.status !== subtask.status) {
        await calculateAndUpdateTaskProgress(subtask.task);
      }
      
      // Refresh assignment data after changes
      mutateExistingToDos();
      mutateExistingToDos();
      
      // Show success message
      toast.success("SubTask updated successfully", {
        description: `SubTask "${formData.subject}" has been updated.`,
      });
      
      // Clear any errors
      setErrors({});
      
      if (onSuccess) {
        onSuccess();
      }
      
      onClose();
    } catch (err: any) {
      console.error('Error updating subtask:', err);
      
      // Show user-friendly error message
      let errorMessage = "Failed to update subtask";
      if (err?.message?.includes('modified')) {
        errorMessage = 'The subtask has been modified by someone else. Please close and reopen the subtask to get the latest version.';
      } else if (err?.message?.includes('permission')) {
        errorMessage = 'You do not have permission to update this subtask.';
      } else if (err?.message) {
        errorMessage = err.message;
      }
      
      toast.error("Failed to update subtask", {
        description: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  
  const handleCancel = () => {
    if (subtask) {
      setFormData({
        subject: subtask.subject || '',
        status: subtask.status || 'Open',
        priority: subtask.priority || 'Medium',
        start_date: subtask.start_date ? subtask.start_date.split(' ')[0] : '',
        end_date: subtask.end_date ? subtask.end_date.split(' ')[0] : '',
        progress: subtask.progress || 0,
        description: subtask.description || '',
        assign_to: currentAssignment, // Reset to current assignment
      });
    }
    setErrors({});
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit SubTask</DialogTitle>
          <DialogDescription>
            Project:{" "}
            <Link
              to={`/projects/${projectName}`}
              className="font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              {projectSubject || projectName}
            </Link>
            <br/>
            Task: <strong>{taskData?.[0]?.subject || subtask?.task}</strong>
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Subject */}
          <div className="space-y-2">
            <Label htmlFor="subject">Subject *</Label>
            <Input
              id="subject"
              value={formData.subject}
              onChange={(e) => handleInputChange('subject', e.target.value)}
              required
              placeholder="Enter subtask subject"
              disabled={isSubmitting}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {/* Status */}
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                value={formData.status}
                onChange={(e) => handleInputChange('status', e.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Open">Open</option>
                <option value="Working">Working</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <select
                id="priority"
                value={formData.priority}
                onChange={(e) => handleInputChange('priority', e.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>
          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_date">Start Date</Label>
              <Input
                id="start_date"
                type="date"
                value={formData.start_date}
                onChange={(e) => handleInputChange('start_date', e.target.value)}
                disabled={isSubmitting}
                className={errors.start_date ? 'border-red-500' : ''}
              />
              {errors.start_date && (
                <p className="text-sm text-red-600 mt-1">{errors.start_date}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="end_date">End Date</Label>
              <Input
                id="end_date"
                type="date"
                value={formData.end_date}
                onChange={(e) => handleInputChange('end_date', e.target.value)}
                disabled={isSubmitting}
                className={errors.end_date ? 'border-red-500' : ''}
              />
              {errors.end_date && (
                <p className="text-sm text-red-600 mt-1">{errors.end_date}</p>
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
              />
          </div>

          {/* Description */}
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


          {/* Assignment */}
          <div className="space-y-2">
            <Label htmlFor="assign_to">Assign To</Label>
            {readOnlyAssignment ? (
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
                  disabled={usersLoading || isSubmitting}
                >
                  <option value="">Select user...</option>
                  {projectUsers?.map((projectUser) => (
                    <option key={projectUser.user || projectUser.name} value={projectUser.user || projectUser.name}>
                        {projectUser.full_name || projectUser.name} 
                        {projectUser.email && ` (${projectUser.email})`}
                      </option>
                  ))}
                </select>
                {usersLoading && <span className="text-sm text-gray-500">Loading users...</span>}
              </>
            )}
          </div>

          {/* Error Display */}
          {updateError && (
            <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
              <p><strong>Error:</strong> {updateError.message || 'Failed to update subtask'}</p>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            <Button type="button" variant="outline" onClick={handleCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || updateLoading}>
              {isSubmitting || updateLoading ? 'Updating...' : 'Update SubTask'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditSubTask;
