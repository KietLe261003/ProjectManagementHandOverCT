import React, { useState } from 'react';
import { useFrappeCreateDoc } from 'frappe-react-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useProjectUsers } from '@/services/projectUsersService';
import { useSubTaskAssignment } from '@/services/subTaskService';
import { useTaskProgressCalculation } from '@/services/taskProgressService';
import { toast } from "sonner";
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
interface CreateSubTaskProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  parentTask?: string;
  onSuccess?: () => void;
}

export const CreateSubTask: React.FC<CreateSubTaskProps> = ({
  isOpen,
  onClose,
  projectName,
  parentTask,
  onSuccess
}) => {
  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    priority: 'Medium',
    status: 'Open',
    task: parentTask || '',
    start_date: '',
    end_date: '',
    progress: 0,
    assign_to: '' // Added assign_to field
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { createDoc, loading } = useFrappeCreateDoc();
  const { assignSubTask } = useSubTaskAssignment();
  const { calculateAndUpdateTaskProgress } = useTaskProgressCalculation();
  
  // Fetch project users for assignment dropdown
  const { data: projectUsers, isLoading: usersLoading } = useProjectUsers(projectName);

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

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.subject.trim()) {
      newErrors.subject = 'SubTask subject is required';
    }

    if (!formData.task.trim()) {
      newErrors.task = 'Parent task is required';
    }

    // Validate dates
    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);
      
      if (startDate > endDate) {
        newErrors.end_date = 'End date must be after or equal to start date';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      // Prepare subtask data (exclude assign_to as it's not a SubTask field)
      const { assign_to, ...subTaskData } = formData;
      
      const newSubTask = await createDoc('SubTask', {
        ...subTaskData,
        project: projectName
      });

      // If assign_to is specified, create assignment
      if (assign_to && newSubTask) {
        await assignSubTask(newSubTask.name, assign_to);
      }

      // Cập nhật progress của parent task sau khi tạo subtask mới
      if (parentTask) {
        try {
          await calculateAndUpdateTaskProgress(parentTask);
        } catch (error) {
          console.error('Error updating task progress after subtask creation:', error);
        }
      }

      // Show success message
      toast.success("SubTask created successfully", {
        description: `SubTask "${formData.subject}" has been created.`,
      });

      // Reset form
      setFormData({
        subject: '',
        description: '',
        priority: 'Medium',
        status: 'Open',
        task: parentTask || '',
        start_date: '',
        end_date: '',
        progress: 0,
        assign_to: ''
      });
      setErrors({});
      
      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (error: any) {
      console.error('Error creating subtask:', error);
      
      // Show user-friendly error message
      let errorMessage = "Failed to create subtask";
      if (error?.message?.includes('permission')) {
        errorMessage = 'You do not have permission to create subtasks for this project.';
      } else if (error?.message?.includes('validation')) {
        errorMessage = 'Please check your input data and try again.';
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      toast.error("Failed to create subtask", {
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
      task: parentTask || '',
      start_date: '',
      end_date: '',
      progress: 0,
      assign_to: ''
    });
    setErrors({});
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-2xl">📌</span>
            Create New SubTask
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-4">
            <div className='flex flex-col gap-4'>
              <Label htmlFor="subject">SubTask Subject *</Label>
              <Input
                id="subject"
                value={formData.subject}
                onChange={(e) => handleInputChange('subject', e.target.value)}
                placeholder="Enter subtask subject..."
                className={errors.subject ? 'border-red-500' : ''}
                disabled={isSubmitting || loading}
              />
              {errors.subject && (
                <p className="text-sm text-red-600 mt-1">{errors.subject}</p>
              )}
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className='flex flex-col gap-4'>
                <Label htmlFor="status">Status</Label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) => handleInputChange('status', e.target.value)}
                  disabled={isSubmitting || loading}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="Open">Open</option>
                  <option value="Working">Working</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className='flex flex-col gap-4'>
                <Label htmlFor="priority">Priority</Label>
                <select
                  id="priority"
                  value={formData.priority}
                  onChange={(e) => handleInputChange('priority', e.target.value)}
                  disabled={isSubmitting || loading}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
                  disabled={isSubmitting || loading}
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
                  disabled={isSubmitting || loading}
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
                disabled={isSubmitting || loading}
              />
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

            {/* Assignment */}
            <div className="space-y-2">
              <Label htmlFor="assign_to">Assign To</Label>
              <select
                id="assign_to"
                value={formData.assign_to}
                onChange={(e) => handleInputChange('assign_to', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={usersLoading || isSubmitting || loading}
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
            </div>

            
          </div>

          {errors.submit && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">
              {errors.submit}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || loading}>
              {isSubmitting || loading ? 'Creating...' : 'Create SubTask'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
