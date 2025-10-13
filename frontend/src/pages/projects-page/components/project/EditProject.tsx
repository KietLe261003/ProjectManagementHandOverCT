import React, { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useUpdateProject } from '@/services';
import type { Project } from '@/types/Projects/Project';
import type { ProjectCreateData } from '@/services/projectService';
import { useForm, Controller } from 'react-hook-form';
import { Combobox } from '@/components/input/Combobox';
import { toast } from '@/utils/toastUtils';
import { useUserRoles } from '@/hooks/useUserRoles';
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

interface EditProjectProps {
  project: Project | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const EditProject: React.FC<EditProjectProps> = ({ project, isOpen, onClose, onSuccess }) => {
  const { updateProject, isLoading } = useUpdateProject();
  const {roles}=useUserRoles();

  // Check if current user can change project status to Completed
  const canMarkAsCompleted = () => {
    // Administrator and Projects Manager can mark as completed
    return roles.includes('Administrator') || roles.includes('Projects Manager');
  };
  
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectCreateData>({
    defaultValues: {
      project_name: '',
      customer: '',
      project_type: '',
      status: 'Open',
      priority: 'Medium',
      department: '',
      team:'',
      company: '',
      cost_center: '',
      expected_start_date: '',
      expected_end_date: '',
      notes: '',
    },
  });

  // Update form data when project changes
  useEffect(() => {
    if (project) {
      reset({
        project_name: project.project_name || '',
        customer: project.customer || '',
        project_type: project.project_type || '',
        status: project.status || 'Open',
        priority: project.priority || 'Medium',
        department: project.department || '',
        team: project.team || '',
        company: project.company || '',
        cost_center: project.cost_center || '',
        expected_start_date: project.expected_start_date ? project.expected_start_date.split(' ')[0] : '',
        expected_end_date: project.expected_end_date ? project.expected_end_date.split(' ')[0] : '',
        notes: project.notes || '',
      });
    }
  }, [project, reset]);

  const onSubmit = async (data: ProjectCreateData) => {
    if (!project) return;

    // Check if user is trying to set status to Completed without permission
    if (data.status === 'Completed' && !canMarkAsCompleted()) {
      toast.error("Permission denied", {
        description: "You don't have permission to mark this project as Completed. Only Projects Manager can do this.",
      });
      return;
    }

    try {
      await updateProject(project.name, data);
      
      toast.success("Project updated successfully");
      
      // Call success callback if provided with small delay to ensure DB is updated
      if (onSuccess) {
        setTimeout(() => {
          onSuccess();
        }, 100);
      }
      
      onClose();
    } catch (err:any) {
      let errorMessage = "Edit project failed";
      if (err?._server_messages) {
        try {
          const serverMsgs = JSON.parse(err._server_messages);
          if (Array.isArray(serverMsgs) && serverMsgs.length > 0) {
            const parsed = JSON.parse(serverMsgs[0]);
            errorMessage = parsed.message || errorMessage;
          }
        } catch (parseErr) {
          console.error("Parse error messages failed:", parseErr);
        }
      } else if (err?.message) {
        errorMessage = err.message;
      }

      toast.error("Update project failed", {
        description: errorMessage,
      });

      console.error("Error updating project:", err);
    }
  };

  const handleCancel = () => {
    if (project) {
      // Reset form to original values
      reset({
        project_name: project.project_name || '',
        customer: project.customer || '',
        project_type: project.project_type || '',
        status: project.status || 'Open',
        priority: project.priority || 'Medium',
        department: project.department || '',
        team: project.team || '',
        company: project.company || '',
        cost_center: project.cost_center || '',
        expected_start_date: project.expected_start_date ? project.expected_start_date.split(' ')[0] : '',
        expected_end_date: project.expected_end_date ? project.expected_end_date.split(' ')[0] : '',
        notes: project.notes || '',
      });
    }
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Project</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Project Name */}
          <div className="space-y-2">
            <Label htmlFor="project_name">Project Name *</Label>
            <Input
              id="project_name"
              {...register('project_name', {
                  required: "Project name is required",
                  maxLength: {
                    value: 100,
                    message: "Project name cannot exceed 100 characters",
                  },
                })}
              placeholder="Enter project name"
            />
            {errors.project_name && (
                <span className="text-red-500 text-sm">
                  {errors.project_name.message}
                </span>
              )}
          </div>

          {/* Project Type and Status */}
          <div className="grid grid-cols-2 gap-4">
            {/* Project Type */}
            <div className="space-y-2">
              <Label htmlFor="project_type">Project Type</Label>
              <Controller
                name="project_type"
                control={control}
                render={({ field }) => (
                  <Combobox
                    doctype="Project Type"
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Select type..."
                    className="w-full"
                  />
                )}
              />
            </div>

            {/* Status */}
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                {...register("status")}
                className="w-full px-3 py-2 border border-gray-300 rounded-md
                          focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Open">Open</option>
                {canMarkAsCompleted() && <option value="Completed">Completed</option>}
                <option value="Cancelled">Cancelled</option>
              </select>
              {!canMarkAsCompleted() && (
                <span className="text-xs text-amber-600">
                  Only Projects Manager can mark as Completed
                </span>
              )}
            </div>
          </div>


          {/* Priority and Team */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Priority</Label>
              <select
                {...register("priority")}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div className="grid gap-2">
              <Label>Team</Label>
              <Controller
                name="team"
                control={control}
                render={({ field }) => (
                  <Combobox
                    doctype="Team"
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Select team..."
                    className="w-full"
                  />
                )}
              />
            </div>
          </div>

          {/* Company and Customer */}
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Company</Label>
              <Controller
                name="company"
                control={control}
                render={({ field }) => (
                  <Combobox
                    doctype="Company"
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Select company..."
                    className="w-full"
                  />
                )}
              />
            </div>

            <div className="grid gap-2">
              <Label>Customer</Label>
              <Controller
                name="customer"
                control={control}
                render={({ field }) => (
                  <Combobox
                    doctype="Customer"
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Select customer..."
                    displayField="customer_name"
                    valueField="name"
                    className="w-full"
                  />
                )}
              />
            </div>
          </div>



          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="expected_start_date">Expected Start Date</Label>
              <Input
                id="expected_start_date"
                type="date"
                {...register('expected_start_date')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="expected_end_date">Expected End Date</Label>
              <Input
                id="expected_end_date"
                type="date"
                {...register('expected_end_date')}
              />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2 [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:mb-1">
            <Label htmlFor="notes">Description</Label>
            <Controller
              name="notes"
              control={control}
              render={({ field }) => (
                <CKEditor
                  editor={ClassicEditor as any}
                  data={field.value || ''}
                  disabled={isLoading}
                  onChange={(_, editor) => field.onChange(editor.getData())}
                  config={{
                    extraPlugins: [Base64UploadPlugin],
                  }}
                />
              )}
            />
          </div>

          <DialogFooter className="flex gap-2">
            <Button type="button" variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Updating...' : 'Update Project'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditProject;
