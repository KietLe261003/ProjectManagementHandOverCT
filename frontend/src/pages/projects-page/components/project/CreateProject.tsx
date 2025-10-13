import { Combobox } from "@/components/input/Combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { useCreateProject } from "@/services";
import { useState } from "react";
import { mutate } from "swr";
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

interface ProjectFormData {
  project_name: string;
  customer?: string;
  project_type?: string;
  status: string;
  priority?: string;
  department?: string;
  team?:string;
  company?: string;
  cost_center?: string;
  project_template?: string;
  expected_start_date?: string;
  expected_end_date?: string;
  notes?: string;
}
import { toast } from '@/utils/toastUtils';
import { useFrappeGetDocList, useFrappeCreateDoc, useFrappePostCall, useFrappeUpdateDoc, useFrappeAuth } from "frappe-react-sdk";
import type { ProjectRDTemplate } from "@/types/Todo/ProjectRDTemplate";
import type { project_phase } from "@/types/Todo/project_phase";
import type { Task } from "@/types/Projects/Task";
interface CreateProjectProps {
  onProjectCreated?: () => void;
}

const CreateProject = ({ onProjectCreated }: CreateProjectProps) => {
  const [open, setOpen] = useState(false);
  const { createProject, isLoading } = useCreateProject();
  const { createDoc: createPhaseDoc } = useFrappeCreateDoc();
  const { createDoc: createTaskDoc } = useFrappeCreateDoc();
  const { updateDoc: updatePhaseDoc } = useFrappeUpdateDoc();
  const { createDoc: createProjectUserDoc } = useFrappeCreateDoc();
  const { currentUser } = useFrappeAuth();
  const { call: getDocData } = useFrappePostCall("frappe.client.get");
  const { call: getTaskApi } = useFrappePostCall("frappe.client.get");
  
  const {data: projectRDTemplates}=useFrappeGetDocList("ProjectRDTemplate", {
    fields: ["name","template_name"],
  })

  // Helper function to create phases and tasks from template
  const createPhasesAndTasks = async (projectName: string, templateName: string) => {
    try {
      // Get the full template data with child tables using API call
      const templateDetails = await getDocData({
        doctype: "ProjectRDTemplate",
        name: templateName
      }) as { message: ProjectRDTemplate };
      
      
      if (!templateDetails?.message) {
        return;
      }

      const template = templateDetails.message;
      
      if (!template.phase || !Array.isArray(template.phase) || template.phase.length === 0) {

        return;
      }

      // Create phases for each phase in the template
      for (const templatePhase of template.phase) {
        try {
          // Get the phase details from project_phase doctype
          const phaseDetails = await getDocData({
            doctype: "project_phase",
            name: templatePhase.phase
          }) as { message: project_phase };
          
          if (!phaseDetails?.message) {
            continue;
          }
          const phase = phaseDetails.message;

          // Create new phase for the project
          const newPhase = await createPhaseDoc("project_phase", {
            subject: phase.subject,
            status: "Open",
            priority: phase.priority || "Medium",
            department: phase.department,
            start_date: phase.start_date,
            end_date: phase.end_date,
            details: phase.details,
            costing: phase.costing,
            project: projectName,
            gate: phase.gate
          });

          // Copy documents for this phase if they exist
          if (phase.documents && Array.isArray(phase.documents) && newPhase?.name) {
            try {
              // Prepare documents array for the new phase
              const documentsToAdd = phase.documents.map(phaseDocument => ({
                documentname: phaseDocument.documentname,
                templatelink: phaseDocument.templatelink || "",
                fileupload: phaseDocument.fileupload || "",
                status: phaseDocument.status || "Trống"
              }));

              // Update the phase with documents using API call
              await updatePhaseDoc("project_phase", newPhase.name, {
                documents: documentsToAdd
              });
            } catch (docError) {
              console.error(`Error adding documents to phase ${newPhase.name}:`, docError);
              
              // Alternative approach: Try to get current phase and update
              try {
                const currentPhaseData = await getDocData({
                  doctype: "project_phase", 
                  name: newPhase.name
                }) as { message: project_phase };

                if (currentPhaseData?.message) {
                  const existingDocs = currentPhaseData.message.documents || [];
                  const newDocs = phase.documents.map(phaseDocument => ({
                    documentname: phaseDocument.documentname,
                    templatelink: phaseDocument.templatelink || "",
                    fileupload: phaseDocument.fileupload || "",
                    status: phaseDocument.status || "Trống"
                  }));

                  await updatePhaseDoc("project_phase", newPhase.name, {
                    documents: [...existingDocs, ...newDocs]
                  });
                }
              } catch (fallbackError) {
                console.error(`Fallback method also failed for phase documents:`, fallbackError);
              }
            }
          }

          // Create tasks for this phase if they exist
          if (phase.tasks && Array.isArray(phase.tasks) && newPhase?.name) {
            for (const phaseTask of phase.tasks) {
              if (phaseTask.task) {
                try {
                  // Get task details
                  const taskDetails = await getTaskApi({
                    doctype: "Task",
                    name: phaseTask.task
                  }) as { message: Task };
                  
                  if (taskDetails?.message) {
                    const task = taskDetails.message;
                    const newTask = await createTaskDoc("Task", {
                      subject: task.subject,
                      project: projectName,
                      type: task.type,
                      status: "Open",
                      priority: task.priority || "Medium",
                      task_weight: task.task_weight,
                      exp_start_date: task.exp_start_date,
                      expected_time: task.expected_time,
                      exp_end_date: task.exp_end_date,
                      duration: task.duration,
                      is_milestone: task.is_milestone,
                      description: task.description,
                      department: task.department,
                      company: task.company
                    });

                    // Create ProjectPhaseTask to link task to phase
                    if (newTask?.name) {
                      try {
                        // Create child table entry to link task to phase
                        await createTaskDoc("Project Phase Task", {
                          parent: newPhase.name,
                          parenttype: "project_phase",
                          parentfield: "tasks",
                          task: newTask.name
                        });
                      } catch (linkError) {
                        console.error(`Error creating ProjectPhaseTask link:`, linkError);
                        
                        // Alternative: Try using updatePhaseDoc to add task to phase
                        try {
                          // Get current phase data first
                          const currentPhaseData = await getDocData({
                            doctype: "project_phase",
                            name: newPhase.name
                          }) as { message: project_phase };

                          if (currentPhaseData?.message) {
                            const currentTasks = currentPhaseData.message.tasks || [];
                            const updatedTasks = [
                              ...currentTasks,
                              {
                                task: newTask.name
                              }
                            ];

                            await updatePhaseDoc("project_phase", newPhase.name, {
                              tasks: updatedTasks
                            });
                          }
                        } catch (updateError) {
                          console.error(`Error updating phase with task:`, updateError);
                        }
                      }
                    }
                  }
                } catch (taskError) {
                  console.error(`Error creating task ${phaseTask.task}:`, taskError);
                }
              }
            }
          }
        } catch (phaseError) {
          console.error(`Error creating phase ${templatePhase.phase}:`, phaseError);
        }
      }
      
      toast.success("Template phases and tasks created successfully");
    } catch (error) {
      console.error("Error creating phases and tasks:", error);
      toast.error("Failed to create phases and tasks from template");
    }
  };

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormData>({
    defaultValues: {
      status: "Open",
      priority: "Medium",
    },
  });

  // Function to add current user to project
  const addUserToProject = async (projectName: string) => {
    if (!currentUser) return;
    
    try {
      await createProjectUserDoc('Project User', {
        parent: projectName,
        parenttype: 'Project',
        parentfield: 'users',
        user: currentUser,
        project_status: 'Open' // Default status for project user
      });
    } catch (error) {
      console.error('Failed to add user to project:', error);
      // Don't throw error here as project creation should still succeed
    }
  };

  const onSubmit = async (data: ProjectFormData) => {
    try {
      // Separate the ProjectRDTemplate from the project data
      const { project_template, ...projectData } = data;
      
      // Create project without the project_template field since it's for ProjectRDTemplate
      const createdProject = await createProject(projectData);

      // Add current user to the project
      if (createdProject?.name) {
        await addUserToProject(createdProject.name);
      }

      // If a template was selected, create phases and tasks
      if (project_template && createdProject?.name) {
        await createPhasesAndTasks(createdProject.name, project_template);
      }

      // Reset form and close dialog on success
      reset();
      setOpen(false);

      // Force refresh all Project-related SWR cache
      mutate(
        (key) => typeof key === "string" && key.includes("Project"),
        undefined,
        { revalidate: true }
      );
      toast.success("Project created successfully");

      // Call callback to refresh projects list
      if (onProjectCreated) {
        onProjectCreated();
      }
    } catch (err: any) {
      let errorMessage = "Create project failed";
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

      toast.error("Create project failed", {
        description: errorMessage,
      });

      console.error("Error creating project:", err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
          <Plus className="mr-2 h-4 w-4" />
          New Project
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Fill in the project details. Fields marked with * are required.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Project Name - Required */}
            <div className="grid gap-2">
              <Label htmlFor="project_name">
                Project Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="project_name"
                {...register("project_name", {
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
              <div className="grid gap-2">
                <Label>Project Type</Label>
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

              <div className="grid gap-2">
                <Label>
                  Status <span className="text-red-500">*</span>
                </Label>

                {/* Hidden input để submit giá trị */}
                <input type="hidden" {...register("status")} value="Open" />

                {/* Khung hiển thị giá trị */}
                <div
                  className="flex h-10 w-full items-center rounded-md border border-input bg-background px-3 py-2 text-sm
                    text-gray-700"
                >
                  Open
                </div>
              </div>
            </div>

            {/* Priority and Team */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>
                  Priority <span className="text-red-500">*</span>
                </Label>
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
                <Label>
                  Team <span className="text-red-500">*</span>
                </Label>
                <Controller
                  name="team"
                  control={control}
                  rules={{
                    required: "Team is required"
                  }}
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
                {errors.team && (
                  <span className="text-red-500 text-sm">
                    {errors.team.message}
                  </span>
                )}
              </div>
            </div>

            {/* Company and Customer */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>
                  Company <span className="text-red-500">*</span>
                </Label>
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

            {/* Project R&D Template */}
            <div className="grid gap-2">
              <Label>Project R&D Template</Label>
              <Controller
                name="project_template"
                control={control}
                render={({ field }) => (
                  <select
                    value={field.value || ""}
                    onChange={field.onChange}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="">Select R&D template...</option>
                    {projectRDTemplates?.map((template: ProjectRDTemplate) => (
                      <option key={template.name} value={template.name}>
                        {template.template_name}
                      </option>
                    ))}
                  </select>
                )}
              />
            </div>

            {/* Expected Start and End Dates */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Expected Start Date</Label>
                <Input type="date" {...register("expected_start_date")} />
              </div>

              <div className="grid gap-2">
                <Label>Expected End Date</Label>
                <Input type="date" {...register("expected_end_date")} />
              </div>
            </div>

            {/* Notes */}
            <div className="grid gap-2 [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:mb-1">
              <Label>Description</Label>
              <Controller
                name="notes"
                control={control}
                render={({ field }) => (
                  <CKEditor
                    editor={ClassicEditor as any}
                    data={field.value || ''}
                    disabled={isSubmitting || isLoading}
                    onChange={(_, editor) => field.onChange(editor.getData())}
                    config={{
                      extraPlugins: [Base64UploadPlugin],
                    }}
                  />
                )}
              />
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={isSubmitting || isLoading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isSubmitting || isLoading ? "Creating..." : "Create Project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CreateProject;
