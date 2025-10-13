import { useState, useEffect } from "react";
import {
  Calendar,
  DollarSign,
  Users,
  Edit,
  BookOpen,
} from "lucide-react";
import {
  useFrappeGetDoc,
  useFrappePostCall,
  useFrappeAuth,
} from "frappe-react-sdk";
import { useForm } from "react-hook-form";
import { mutate } from "swr";

import { Button } from "@/components/ui/button";
import type { Project } from "@/types/Projects/Project";
import { formatCurrency } from "@/utils/formatCurrency";
import { ProjectTaskManagement } from "../ProjectTaskManagement";
import { FileAttachments } from "@/components/FileAttachments";
import { PhaseDetails } from "../phase/PhaseDetails";
import { TaskDetails } from "../task/TaskDetails";
import { SubTaskDetails } from "../subtask/SubTaskDetails";
import { TeamManagement } from "../team/TeamManagement";
import ListDocument from "../documents/ListDocument";
import EditProject from "./EditProject";
import DeleteProject from "./DeleteProject";
import { AddTeamMemberDialog } from "./AddTeamMemberDialog";
import { useUserRoles } from "@/hooks/useUserRoles";
import CommentList from "@/components/CommentList";
import { ProjectMaterialRequestForm } from "@/components/ProjectMaterialRequestForm";
import { useNavigate } from "react-router";
// import { useProjectProgressUpdate } from '@/hooks/useProjectProgressUpdate'

interface DetailProjectProps {
  project: Project | null;
  onBack: () => void;
}

interface OwnerFormData {
  owner: string;
}

export function DetailProject({
  project,
  onBack,
}: DetailProjectProps) {
  const [activeTab, setActiveTab] = useState<
    | "overview"
    | "tasks"
    | "team"
    | "documents"
    | "phase-details"
    | "task-details"
    | "subtask-details"
  >("overview");
  const [selectedPhase, setSelectedPhase] = useState<any>(null);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [selectedSubTask, setSelectedSubTask] = useState<any>(null);
  const navigate = useNavigate();
  // Member management states
  const [showAddMemberDialog, setShowAddMemberDialog] = useState(false);

  // Owner management states
  const [showEditOwnerDialog, setShowEditOwnerDialog] = useState(false);

  // Edit and Delete project states
  const [showEditProjectDialog, setShowEditProjectDialog] = useState(false);
  const [showDeleteProjectDialog, setShowDeleteProjectDialog] = useState(false);
  
  // Material Request states
  const [showMaterialRequestForm, setShowMaterialRequestForm] = useState(false);

  // Reset form states when edit owner dialog closes
  useEffect(() => {
    if (!showEditOwnerDialog) {
      editOwnerForm.reset();
      editOwnerForm.clearErrors();
    }
  }, [showEditOwnerDialog]);

  // Reset all states when project changes
  useEffect(() => {
    if (project?.name) {
      setActiveTab("overview");
      setSelectedPhase(null);
      setSelectedTask(null);
      setSelectedSubTask(null);
      setShowAddMemberDialog(false);
      setShowEditOwnerDialog(false);
      setShowEditProjectDialog(false);
      setShowDeleteProjectDialog(false);
      setShowMaterialRequestForm(false);
      // editOwnerForm.reset(); // This will be called after form initialization
    }
  }, [project?.name]);

  // Fetch complete project data with users field
  const {
    data: fullProjectData,
    isLoading: loadingProject,
    mutate: refreshProject,
  } = useFrappeGetDoc(
    "Project",
    project?.name || "",
    {
      revalidateIfStale: true,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );
  const { call: deleteCall } = useFrappePostCall("frappe.client.delete");
  // Fetch project owner details
  const {
    data: ownerData,
    error: ownerError,
    isLoading: ownerLoading,
  } = useFrappeGetDoc(
    "User",
    project?.owner || "",
    {
      revalidateIfStale: true,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  // Fetch subtask data for refresh after update
  const { data: subtaskData, mutate: refreshSubTask } = useFrappeGetDoc(
    "SubTask",
    selectedSubTask?.name || "",
    {
      revalidateIfStale: true,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );
   const {roles}=useUserRoles();
  const hasProjectManager = roles.includes('Project Manager') || roles.includes('Projects Manager');
   const canMarkAsCompleted = () => {
    // Administrator can always mark as completed
    if (currentUser === 'Administrator') {
      return true;
    }

    // Project owner can mark as completed
    if (project?.owner === currentUser) {
      return true;
    }

    // Check if user is Project Manager (Owner Substitute)
    const currentUserInProject = projectUsers.find((user: any) => user.user === currentUser);
    if (currentUserInProject?.project_status === 'Project Manager (Owner Substitute)') {
      return true;
    }
    if (hasProjectManager) {
      return true;
    }


    return false;
  };
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'High':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'Medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };
  // Fetch task data for refresh after update
  const { data: taskData, mutate: refreshTask } = useFrappeGetDoc(
    "Task",
    selectedTask?.name || "",
    {
      fields: ['name', 'subject', 'status', 'priority', 'exp_start_date', 'exp_end_date', 'progress', 'description', 'project','team','company'],
      revalidateIfStale: true,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  // Get current user to check permissions
  const { currentUser } = useFrappeAuth();

  // Get users from the project data
  const projectUsers = fullProjectData?.users || project?.users || [];
  const loadingUsers = loadingProject;

  // Get actual project progress from API
  const projectProgress = fullProjectData?.percent_complete || project?.percent_complete || 0;

  // Function to refresh subtask data after update
  const handleRefreshSubTask = async () => {
    if (selectedSubTask?.name) {
      try {
        await refreshSubTask();
      } catch (error) {
        console.error("Error refreshing subtask data:", error);
      }
    }
  };

  // Function to refresh task data after update
  const handleRefreshTask = async () => {
    if (selectedTask?.name) {
      try {
        await refreshTask();
      } catch (error) {
        console.error("Error refreshing task data:", error);
      }
    }
  };

  // Function to refresh task by task name (for when subtask updates affect parent task)
  const handleRefreshTaskByName = async (taskName: string) => {
    if (selectedTask?.name === taskName) {
      await handleRefreshTask();
    }
  };

  // Auto-update selectedSubTask when subtaskData changes
  useEffect(() => {
    if (subtaskData && selectedSubTask && selectedSubTask.name === subtaskData.name) {
      setSelectedSubTask(subtaskData);
    }
  }, [subtaskData, selectedSubTask?.name]);

  // Auto-update selectedTask when taskData changes
  useEffect(() => {
    if (taskData && selectedTask && selectedTask.name === taskData.name) {
      setSelectedTask(taskData);
    }
  }, [taskData, selectedTask?.name]);

  // Form hooks for owner management
  const editOwnerForm = useForm<OwnerFormData>();
  
  // Reset form when project changes
  useEffect(() => {
    if (project?.name) {
      editOwnerForm.reset();
      // Force refresh project data
      if (refreshProject) {
        refreshProject();
      }
    }
  }, [project?.name, editOwnerForm, refreshProject]);
  const handleRemoveMember = async (userToRemove: string) => {
    if (!project?.name) return;

    if (
      !confirm("Are you sure you want to remove this member from the project?")
    ) {
      return;
    }

    try {
      // Find the user record to delete
      const userRecord = projectUsers.find(
        (u: any) => u.user === userToRemove
      );
      
      if (!userRecord?.name) {
        alert("User record not found.");
        return;
      }

      // Delete the Project User record
      await deleteCall({
        doctype: "Project User",
        name: userRecord.name,
      });

      // Success - refresh data
      setTimeout(() => refreshProject(), 1000);

      // Show success message
      alert("Member removed successfully!");
    } catch (error) {
      console.error("Error removing member:", error);

      // Handle different types of errors gracefully
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      if (
        errorMessage.includes("Email Account") ||
        errorMessage.includes("OutgoingEmailError") ||
        errorMessage.includes("email") ||
        errorMessage.includes("SMTP")
      ) {
        // Refresh to check if member was actually removed
        setTimeout(() => {
          refreshProject();
          alert(
            "Member removed successfully! (Email notification failed to send, but member was removed from project)"
          );
        }, 1000);
      } else if (
        errorMessage.includes("PermissionError") ||
        errorMessage.includes("Not permitted")
      ) {
        alert(
          "You do not have permission to remove members from this project."
        );
      } else if (errorMessage.includes("ValidationError")) {
        alert("Cannot remove member: Validation error occurred.");
      } else if (
        errorMessage.includes("LinkExistsError") ||
        errorMessage.includes("Cannot delete")
      ) {
        alert(
          "Cannot remove member: This user may have linked records (tasks, timesheets, etc.). Please remove or reassign those records first."
        );
      } else if (errorMessage.includes("is not a member of this project")) {
        alert("This user is not a member of the project.");
        // Refresh to sync the UI
        setTimeout(() => refreshProject(), 500);
      } else {
        try {
          // Fallback to direct deletion
          const userRecord = projectUsers.find(
            (u: any) => u.user === userToRemove
          );
          if (userRecord?.name) {
            await deleteCall({
              doctype: "Project User",
              name: userRecord.name,
            });

            setTimeout(() => refreshProject(), 1000);
            alert("Member removed successfully! (Using fallback method)");
          } else {
            alert("User record not found.");
          }
        } catch (fallbackError) {
          console.error("Fallback method also failed:", fallbackError);
          alert(`Failed to remove member: ${errorMessage}`);
        }
      }
    }
  };

  // Check if current user is the project owner
  const isCurrentUserOwner = () => {
    return project?.owner === currentUser || currentUser === "Administrator";
  };

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString();
  };
  // Handle edit project
  const handleEditProject = () => {
    setShowEditProjectDialog(true);
  };
  // Handle edit success
  const handleEditSuccess = () => {
    refreshProject(); // Refresh current project data

    // Also refresh the projects list in parent component if needed
    // This will help update any cached data throughout the app
    mutate(
      (key) => typeof key === "string" && key.includes("Project"),
      undefined,
      { revalidate: true }
    );
  };

  // Handle delete success
  const handleDeleteSuccess = () => {
    onBack(); // Go back to projects list after successful deletion
  };

  if (!project) return null;

  // Use fullProjectData if available, fallback to project prop
  const currentProject = fullProjectData || project;
  return (
    <div className="bg-slate-50">
      {/* Project Header - UAV Style */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white shadow-2xl">
        <div className="mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-6">
              <div className="h-20 w-20 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center shadow-lg border border-white/20">
                <span className="text-3xl font-bold text-white">
                  {currentProject.project_name.charAt(0).toUpperCase()}
                </span>
              </div>
              <div>
                <div className="flex items-center space-x-3 mb-2">
                  <h1 className="text-4xl font-bold tracking-tight">
                    {currentProject.project_name}
                  </h1>
                  <span
                    className={`px-4 py-2 text-sm font-semibold rounded-full ${
                      currentProject.status === "Open"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                        : currentProject.status === "Completed"
                        ? "bg-blue-500/20 text-blue-300 border border-blue-400/30"
                        : "bg-red-500/20 text-red-300 border border-red-400/30"
                    }`}
                  >
                    {currentProject.status || "Open"}
                  </span>
                </div>
                <div className="flex items-center space-x-4 text-slate-300">
                  <span className="flex items-center">
                    <svg
                      className="w-5 h-5 mr-2"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {formatDate(currentProject.expected_end_date)}
                  </span>
                  {currentProject.project_type && (
                    <span className="flex items-center">
                      <svg
                        className="w-5 h-5 mr-2"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M17.707 9.293a1 1 0 010 1.414l-7 7a1 1 0 01-1.414 0l-7-7A.997.997 0 012 10V5a3 3 0 013-3h5c.256 0 .512.098.707.293l7 7zM5 6a1 1 0 100-2 1 1 0 000 2z"
                          clipRule="evenodd"
                        />
                      </svg>
                      {currentProject.project_type}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {/* <Button
                variant="outline"
                size="lg"
                onClick={() => setShowMaterialRequestForm(true)}
                className="bg-emerald-500/20 border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/30 backdrop-blur-sm"
              >
                <ShoppingCart className="h-5 w-5 mr-2" />
                Tạo Đơn Mua Hàng
              </Button> */}
              <Button
                variant="outline"
                size="lg"
                onClick={handleEditProject}
                className="bg-white/10 border-white/30 text-white hover:bg-white/20 backdrop-blur-sm"
              >
                <Edit className="h-5 w-5 mr-2" />
                Edit Project
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => navigate(-1)}
                className="text-white hover:bg-white/10 backdrop-blur-sm"
              >
                <svg
                  className="w-5 h-5 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 19l-7-7m0 0l7-7m-7 7h18"
                  />
                </svg>
                Back to Projects
              </Button>
            </div>
          </div>

          {/* Progress Overview */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20 hover:bg-white/15 transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-300 text-sm font-medium">Progress</p>
                  <p className="text-3xl font-bold text-white">
                    {projectProgress}%
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-white/20 flex items-center justify-center">
                  <svg
                    className="w-6 h-6"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
              <div className="mt-3 w-full bg-white/20 rounded-full h-2">
                <div
                  className="bg-white h-2 rounded-full transition-all duration-1000 ease-out"
                  style={{ width: `${projectProgress}%` }}
                />
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20 hover:bg-white/15 transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-300 text-sm font-medium">Budget</p>
                  <p className="text-2xl font-bold text-white">
                    {formatCurrency(currentProject.estimated_costing)}
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-emerald-500/30 flex items-center justify-center">
                  <DollarSign className="w-6 h-6" />
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20 hover:bg-white/15 transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-300 text-sm font-medium">
                    Team Size
                  </p>
                  <p className="text-2xl font-bold text-white">
                    {(projectUsers?.length || 0)}
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-slate-500/30 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20 hover:bg-white/15 transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-300 text-sm font-medium">
                    Days Left
                  </p>
                  <p className="text-2xl font-bold text-white">
                    {currentProject.expected_end_date
                      ? Math.max(
                          0,
                          Math.ceil(
                            (new Date(
                              currentProject.expected_end_date
                            ).getTime() -
                              new Date().getTime()) /
                              (1000 * 3600 * 24)
                          )
                        )
                      : "N/A"}
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-orange-500/30 flex items-center justify-center">
                  <Calendar className="w-6 h-6" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs - UAV Style */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 overflow-x-auto scrollbar-hide">
            {[
              { id: "overview", label: "Overview", icon: "📊" },
              { id: "tasks", label: "Tasks & Phases", icon: "📋" },
              {
                id: "team",
                label: `Team (${(projectUsers?.length || 0)})`,
                icon: "👥",
              },
              canMarkAsCompleted() && { id: "documents", label: "Documents", icon: "📄" },
              ...(selectedPhase
                ? [
                    {
                      id: "phase-details",
                      label: `📋 ${selectedPhase.subject}`,
                      icon: "🔍",
                    },
                  ]
                : []),
              ...(selectedTask
                ? [
                    {
                      id: "task-details",
                      label: `📝 ${selectedTask.subject || selectedTask.name}`,
                      icon: "🔍",
                    },
                  ]
                : []),
              ...(selectedSubTask
                ? [
                    {
                      id: "subtask-details",
                      label: `📌 ${
                        selectedSubTask.subject || selectedSubTask.name
                      }`,
                      icon: "🔍",
                    },
                  ]
                : []),
            ].filter(Boolean).map((tab: any) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                title={tab.label} // Add tooltip for full text
                className={`py-4 px-6 text-sm font-medium border-b-2 transition-all duration-200 whitespace-nowrap flex items-center space-x-2 min-w-0 max-w-xs ${
                  activeTab === tab.id
                    ? "border-slate-600 text-slate-800 bg-slate-50"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <span className="flex-shrink-0">{tab.icon}</span>
                <span className="truncate">{tab.label}</span>
                {(tab.id === "phase-details" ||
                  tab.id === "task-details" ||
                  tab.id === "subtask-details") && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (tab.id === "phase-details") {
                        setSelectedPhase(null);
                        setActiveTab("tasks");
                      } else if (tab.id === "task-details") {
                        setSelectedTask(null);
                        setActiveTab("tasks");
                      } else {
                        setSelectedSubTask(null);
                        setActiveTab("tasks");
                      }
                    }}
                    className="ml-2 p-1 rounded-full hover:bg-slate-200 transition-colors"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content - UAV Style Background */}
      <div className="bg-slate-50">
        <div className=" mx-auto py-8">
          <div className="space-y-8">
            {activeTab === "overview" && (
              <div className="space-y-8">
                {/* Main Content - Single Column Layout */}
                <div className="space-y-8">
                {/* Description Card */}
                {(currentProject.description ||
                  currentProject.project_description ||
                  currentProject.notes) && (
                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 mt-2">
                    <div className="px-8 py-6 border-b border-slate-200">
                      <h3 className="text-base font-semibold text-slate-900 mb-4">Description</h3>
                      <div 
                        className="text-slate-900 leading-relaxed prose prose-slate max-w-none [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1 [&_p]:mb-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mb-2 [&_strong]:font-semibold [&_em]:italic [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_img]:my-4"
                        dangerouslySetInnerHTML={{
                          __html: currentProject.description ||
                            currentProject.project_description ||
                            currentProject.notes || ''
                        }}
                      />
                    </div>
                  </div>
                )}
                {/* Project Information Card */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200">
                {/* Header */}
                <div className="px-8 py-6">
                  <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-3">
                    <div className="h-9 w-9 bg-slate-100 rounded-lg flex items-center justify-center">
                      <BookOpen className="h-5 w-5 text-slate-600" />
                    </div>
                    Project Information
                  </h3>
                </div>
                {/* Body */}
                <div className="px-8 pb-8">
                  <div className="divide-y divide-slate-200">
                    {currentProject.expected_start_date && (
                      <div className="flex justify-between py-3">
                        <span className="text-sm text-slate-600">Start Date</span>
                        <span className="text-sm font-medium text-slate-900">
                          {formatDate(currentProject.expected_start_date)}
                        </span>
                      </div>
                    )}

                    {currentProject.expected_end_date && (
                      <div className="flex justify-between py-3">
                        <span className="text-sm text-slate-600">End Date</span>
                        <span className="text-sm font-medium text-slate-900">
                          {formatDate(currentProject.expected_end_date)}
                        </span>
                      </div>
                    )}

                    {currentProject.customer && (
                      <div className="flex justify-between py-3">
                        <span className="text-sm text-slate-600">Customer</span>
                        <span className="text-sm font-medium text-slate-900">
                          {currentProject.customer}
                        </span>
                      </div>
                    )}

                    {currentProject.priority && (
                      <div className="flex justify-between py-3">
                        <span className="text-sm text-slate-600">Priority</span>
                        <span
                          className={`
                            inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border
                            ${getPriorityColor(currentProject.priority)}
                          `}
                        >
                          {currentProject.priority}
                        </span>
                      </div>
                    )}

                    {currentProject.team && (
                      <div className="flex justify-between py-3">
                        <span className="text-sm text-slate-600">Team</span>
                        <span className="text-sm font-medium text-slate-900">
                          {currentProject.team}
                        </span>
                      </div>
                    )}

                    {currentProject.company && (
                      <div className="flex justify-between py-3">
                        <span className="text-sm text-slate-600">Company</span>
                        <span className="text-sm font-medium text-slate-900">
                          {currentProject.company}
                        </span>
                      </div>
                    )}
                  </div>
                  </div>
                 </div>

                {/* Project Documents Section */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200">
                  <div className="px-8 py-6">
                    <FileAttachments
                      doctype="Project"
                      docname={project?.name}
                      title="Project Documents"
                      allowUpload={true}
                      allowDelete={true}
                      className="mt-0"
                    />
                  </div>
                </div>
                </div>
                <CommentList referenceDoctype="Project" referenceName={project.name} />
              </div>
            )}

            {activeTab === "team" && (
              <TeamManagement
                project={project}
                projectUsers={projectUsers}
                loadingUsers={loadingUsers}
                onRefreshUsers={refreshProject}
                onRemoveMember={handleRemoveMember}
                isCurrentUserOwner={isCurrentUserOwner}
                ownerData={ownerData}
                ownerLoading={ownerLoading}
                ownerError={ownerError}
                editOwnerForm={editOwnerForm}
                setShowEditOwnerDialog={setShowEditOwnerDialog}
              />
            )}

            {activeTab === "documents" && (
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="p-8">
                  <ListDocument projectName={project?.name} />
                </div>
              </div>
            )}

            {activeTab === "tasks" && (
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="p-8">
                  <ProjectTaskManagement
                    projectName={project.name}
                    onViewPhaseDetails={(phase) => {
                      setSelectedPhase(phase);
                      setActiveTab("phase-details");
                    }}
                    onViewTaskDetails={(task) => {
                      setSelectedTask(task);
                      setActiveTab("task-details");
                    }}
                    onViewSubTaskDetails={(subtask) => {
                      setSelectedSubTask(subtask);
                      setActiveTab("subtask-details");
                    }}
                  />
                </div>
              </div>
            )}

            {activeTab === "phase-details" && selectedPhase && (
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="p-8">
                  <PhaseDetails
                    phase={selectedPhase}
                    projectName={project.name}
                    onBack={() => setActiveTab("tasks")}
                    onViewTaskDetails={(task) => {
                      setSelectedTask(task);
                      setActiveTab("task-details");
                    }}
                    onPhaseUpdated={async () => {
                      refreshProject();
                    }}
                    onPhaseDeleted={async () => {
                      refreshProject();
                      setActiveTab("tasks");
                      setSelectedPhase(null);
                    }}
                    onTaskCreated={async () => {
                      refreshProject();
                    }}
                  />
                 <CommentList referenceDoctype="project_phase" referenceName={selectedPhase.name} />
                </div>
              </div>
            )}
            {activeTab === "task-details" && selectedTask && (
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="p-8">
                  <TaskDetails
                    task={selectedTask}
                    projectName={project.name}
                    onBack={() => setActiveTab("tasks")}
                    onViewSubTaskDetails={(subtask) => {
                      setSelectedSubTask(subtask);
                      setActiveTab("subtask-details");
                    }}
                    onTaskUpdated={async () => {
                      // Refresh project data when task is updated
                      refreshProject();
                      // Refresh task data to show updated information
                      await handleRefreshTask();
                    }}
                    onTaskDeleted={async () => {
                      // Refresh project data and go back to tasks when task is deleted
                      refreshProject();
                      setActiveTab("tasks");
                      setSelectedTask(null);
                    }}
                  />
                <CommentList referenceDoctype="Task" referenceName={selectedTask.name} />
                </div>
              </div>
            )}

            {activeTab === "subtask-details" && selectedSubTask && (
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="p-8">
                  <SubTaskDetails
                    subtask={selectedSubTask}
                    projectName={project.name}
                    onBack={() => setActiveTab("tasks")}
                    onSubTaskUpdated={async () => {
                      // Refresh project data when subtask is updated
                      refreshProject();
                      // Refresh subtask data to show updated information
                      await handleRefreshSubTask();
                      // Refresh parent task data to update task progress
                      if (selectedSubTask?.task) {
                        await handleRefreshTaskByName(selectedSubTask.task);
                      }
                    }}
                    onSubTaskDeleted={async () => {
                      // Refresh project data and go back to tasks when subtask is deleted
                    refreshProject();
                      setActiveTab("tasks");
                      setSelectedSubTask(null);
                    }}
                  />
                  <CommentList referenceDoctype="SubTask" referenceName={selectedSubTask.name} />
                </div>
              </div>  
            )}
          </div>
        </div>
      </div>
      {/* Add Member Dialog */}
      <AddTeamMemberDialog
        isOpen={showAddMemberDialog}
        onClose={() => setShowAddMemberDialog(false)}
        projectName={project.name}
        onSuccess={() => {
          setTimeout(() => refreshProject(), 1000);
        }}
      />

      {/* Edit Project Dialog */}
      <EditProject
        project={project}
        isOpen={showEditProjectDialog}
        onClose={() => setShowEditProjectDialog(false)}
        onSuccess={handleEditSuccess}
      />

      {/* Delete Project Dialog */}
      <DeleteProject
        project={project}
        isOpen={showDeleteProjectDialog}
        onClose={() => setShowDeleteProjectDialog(false)}
        onSuccess={handleDeleteSuccess}
      />

      {/* Material Request Form */}
      {project && (
        <ProjectMaterialRequestForm
          project={project}
          isOpen={showMaterialRequestForm}
          onClose={() => setShowMaterialRequestForm(false)}
          onSubmit={(data) => {
            console.log('Material Request submitted:', data);
            // Here you can add logic to handle successful submission
            // e.g., refresh data, show success message, etc.
          }}
        />
      )}
    </div>
  );
}
