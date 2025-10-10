import React, { useState, useEffect } from "react";
import { useFrappeGetDocList, useFrappeGetDoc } from "frappe-react-sdk";
import type { Comment } from "@/types/Core/Comment";
import type { Task } from "@/types/Projects/Task";
import type { Project } from "@/types/Projects/Project";
import type { Event } from "@/types/Desk/Event";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useUsers } from "@/services";
import { useNavigate } from "react-router-dom";
import { 
  MessageCircle, 
  Heart, 
  Info, 
  Tag, 
  GitBranch, 
  FilePlus, 
  Send, 
  XCircle, 
  Edit, 
  Trash2, 
  UserPlus, 
  CheckCircle, 
  Paperclip, 
  Share2,
  Link,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  FolderOpen,
  Calendar
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface RecentActivitiesProps {
  className?: string;
}

// Map comment types to icons and colors
const getCommentTypeInfo = (commentType: Comment['comment_type']) => {
  const typeMap = {
    Comment: { icon: MessageCircle, color: "text-blue-600", bgColor: "bg-blue-50" },
    Like: { icon: Heart, color: "text-red-600", bgColor: "bg-red-50" },
    Info: { icon: Info, color: "text-gray-600", bgColor: "bg-gray-50" },
    Label: { icon: Tag, color: "text-purple-600", bgColor: "bg-purple-50" },
    Workflow: { icon: GitBranch, color: "text-indigo-600", bgColor: "bg-indigo-50" },
    Created: { icon: FilePlus, color: "text-green-600", bgColor: "bg-green-50" },
    Submitted: { icon: Send, color: "text-blue-600", bgColor: "bg-blue-50" },
    Cancelled: { icon: XCircle, color: "text-red-600", bgColor: "bg-red-50" },
    Updated: { icon: Edit, color: "text-yellow-600", bgColor: "bg-yellow-50" },
    Deleted: { icon: Trash2, color: "text-red-600", bgColor: "bg-red-50" },
    Assigned: { icon: UserPlus, color: "text-teal-600", bgColor: "bg-teal-50" },
    "Assignment Completed": { icon: CheckCircle, color: "text-green-600", bgColor: "bg-green-50" },
    Attachment: { icon: Paperclip, color: "text-gray-600", bgColor: "bg-gray-50" },
    "Attachment Removed": { icon: Trash2, color: "text-red-600", bgColor: "bg-red-50" },
    Shared: { icon: Share2, color: "text-blue-600", bgColor: "bg-blue-50" },
    Unshared: { icon: Share2, color: "text-gray-600", bgColor: "bg-gray-50" },
    Bot: { icon: MessageCircle, color: "text-purple-600", bgColor: "bg-purple-50" },
    Relinked: { icon: Link, color: "text-indigo-600", bgColor: "bg-indigo-50" },
    Edit: { icon: Edit, color: "text-yellow-600", bgColor: "bg-yellow-50" },
  };

  return typeMap[commentType] || { icon: MessageCircle, color: "text-gray-600", bgColor: "bg-gray-50" };
};

// Get Vietnamese label for comment type
const getCommentTypeLabel = (commentType: Comment['comment_type']) => {
  const labelMap = {
    Comment: "Bình luận",
    Like: "Thích",
    Info: "Thông tin",
    Label: "Nhãn",
    Workflow: "Quy trình",
    Created: "Đã tạo",
    Submitted: "Đã gửi",
    Cancelled: "Đã hủy",
    Updated: "Đã cập nhật",
    Deleted: "Đã xóa",
    Assigned: "Đã giao việc",
    "Assignment Completed": "Hoàn thành giao việc",
    Attachment: "Đã đính kèm",
    "Attachment Removed": "Đã xóa đính kèm",
    Shared: "Đã chia sẻ",
    Unshared: "Đã hủy chia sẻ",
    Bot: "Bot",
    Relinked: "Đã liên kết lại",
    Edit: "Đã chỉnh sửa",
  };

  return labelMap[commentType] || commentType;
};

export const RecentActivities: React.FC<RecentActivitiesProps> = ({ className = "" }) => {
  const { data: users } = useUsers();
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedActivity, setSelectedActivity] = useState<Comment | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const itemsPerPage = 5;

  const {
    data: activities,
    isLoading,
    error,
    mutate,
  } = useFrappeGetDocList<Comment>("Comment", {
    fields: [
      "name",
      "creation",
      "modified",
      "owner",
      "comment_type",
      "comment_by",
      "subject",
      "content",
      "reference_doctype",
      "reference_name",
      "comment_email",
      "ip_address",
      "seen",
      "published",
    ],
    orderBy: {
      field: "creation",
      order: "desc",
    },
    limit: 50, // Lấy 50 records để phân trang
  });

  // Fetch task details if selected activity references a Task
  const { data: taskDetails } = useFrappeGetDoc<Task>(
    "Task",
    selectedActivity?.reference_doctype === "Task" ? selectedActivity.reference_name : undefined
  );

  // Fetch event details if selected activity references an Event
  const { data: eventDetails } = useFrappeGetDoc<Event>(
    "Event",
    selectedActivity?.reference_doctype === "Event" ? selectedActivity.reference_name : undefined
  );

  // Fetch project details if task has a project
  const { data: projectDetails } = useFrappeGetDoc<Project>(
    "Project",
    taskDetails?.project || undefined
  );

  // Fetch all Tasks to get subject names
  const { data: allTasks } = useFrappeGetDocList<Task>("Task", {
    fields: ["name", "subject", "project"],
    limit: 1000,
  });

  // Fetch all Projects to get project names
  const { data: allProjects } = useFrappeGetDocList<Project>("Project", {
    fields: ["name", "project_name"],
    limit: 1000,
  });

  // Fetch all Events to get subject names
  const { data: allEvents } = useFrappeGetDocList<Event>("Event", {
    fields: ["name", "subject"],
    limit: 1000,
  });

  // Get display name for reference document
  const getReferenceName = (doctype?: string, name?: string) => {
    if (!doctype || !name) return name || "";
    
    if (doctype === "Task") {
      const task = allTasks?.find(t => t.name === name);
      return task?.subject || name;
    }
    
    if (doctype === "Project") {
      const project = allProjects?.find(p => p.name === name);
      return project?.project_name || name;
    }

    if (doctype === "Event") {
      const event = allEvents?.find(e => e.name === name);
      return event?.subject || name;
    }
    
    return name;
  };

  // Auto refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      mutate();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [mutate]);

  // Handle manual refresh
  const handleRefresh = () => {
    mutate();
  };

  // Handle activity click
  const handleActivityClick = (activity: Comment) => {
    setSelectedActivity(activity);
    setIsDialogOpen(true);
  };

  // Calculate pagination
  const totalPages = activities ? Math.ceil(activities.length / itemsPerPage) : 0;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentActivities = activities?.slice(startIndex, endIndex) || [];

  // Get user display name
  const getUserDisplayName = (email?: string) => {
    if (!email) return "Người dùng";
    const user = users?.find((u) => u.name === email);
    return user?.full_name || user?.first_name || email.split("@")[0];
  };

  // Get user avatar
  const getUserAvatar = (email?: string) => {
    if (!email) return null;
    const user = users?.find((u) => u.name === email);
    return user?.user_image;
  };

  // Get user initials
  const getUserInitials = (email?: string) => {
    const name = getUserDisplayName(email);
    return name
      .split(" ")
      .map((n: string) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // Strip HTML tags from content
  const stripHtml = (html?: string) => {
    if (!html) return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  };

  if (isLoading) {
    return (
      <div className={`bg-white rounded-lg shadow-sm border border-gray-200 p-6 ${className}`}>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-white rounded-lg shadow-sm border border-gray-200 p-6 ${className}`}>
        <div className="text-center text-red-600">
          <p className="font-medium">Không thể tải hoạt động gần đây</p>
          <p className="text-sm mt-1">{error.message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 ${className}`}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Hoạt động gần đây</h2>
          <p className="text-sm text-gray-500 mt-1">
            Hiển thị {currentActivities.length} / {activities?.length || 0} hoạt động
          </p>
        </div>
        <button
          onClick={handleRefresh}
          className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          title="Làm mới"
        >
          <RefreshCw className="h-5 w-5 text-gray-600" />
        </button>
      </div>

      {/* Activity List */}
      <div className="divide-y divide-gray-100">
        {!currentActivities || currentActivities.length === 0 ? (
          <div className="px-6 py-8 text-center text-gray-500">
            <MessageCircle className="h-12 w-12 mx-auto mb-3 text-gray-300" />
            <p className="text-sm">Chưa có hoạt động nào</p>
          </div>
        ) : (
          currentActivities.map((activity) => {
            const typeInfo = getCommentTypeInfo(activity.comment_type);
            const Icon = typeInfo.icon;
            const userEmail = activity.comment_by || activity.owner;

            return (
              <div
                key={activity.name}
                onClick={() => handleActivityClick(activity)}
                className="px-6 py-3 hover:bg-gray-50 transition-colors duration-150 cursor-pointer"
              >
                <div className="flex items-start space-x-3">
                  {/* User Avatar */}
                  <div className="flex-shrink-0">
                    {getUserAvatar(userEmail) ? (
                      <img
                        src={getUserAvatar(userEmail)!}
                        alt={getUserDisplayName(userEmail)}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                        <span className="text-xs font-medium text-white">
                          {getUserInitials(userEmail)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Activity Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {getUserDisplayName(userEmail)}
                      </p>
                      <span className="text-gray-300">•</span>
                      <div className={`flex items-center space-x-1 px-2 py-0.5 rounded-full ${typeInfo.bgColor}`}>
                        <Icon className={`h-3 w-3 ${typeInfo.color}`} />
                        <span className={`text-xs font-medium ${typeInfo.color}`}>
                          {getCommentTypeLabel(activity.comment_type)}
                        </span>
                      </div>
                      <span className="text-xs text-gray-400 ml-auto">
                        {formatDistanceToNow(new Date(activity.creation), {
                          addSuffix: true,
                          locale: vi,
                        })}
                      </span>
                    </div>

                    {/* Reference Info */}
                    {activity.reference_doctype && activity.reference_name && (
                      <p className="text-xs text-gray-500 truncate">
                        <span className="font-medium">{activity.reference_doctype}</span>:{" "}
                        <span className="text-gray-700">
                          {getReferenceName(activity.reference_doctype, activity.reference_name)}
                        </span>
                      </p>
                    )}

                    {/* Subject or Content */}
                    {activity.subject && (
                      <p className="text-sm text-gray-700 line-clamp-1 mt-1">
                        {activity.subject}
                      </p>
                    )}
                    {activity.content && (
                      <p className="text-sm text-gray-600 line-clamp-1 mt-1">
                        {stripHtml(activity.content)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Trang {currentPage} / {totalPages}
          </p>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-4 w-4 text-gray-600" />
            </button>
            <button
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-4 w-4 text-gray-600" />
            </button>
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <span>Chi tiết hoạt động</span>
            </DialogTitle>
            <DialogDescription>
              Thông tin chi tiết về hoạt động này
            </DialogDescription>
          </DialogHeader>

          {selectedActivity && (
            <div className="space-y-4">
              {/* User Info */}
              <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
                {getUserAvatar(selectedActivity.comment_by || selectedActivity.owner) ? (
                  <img
                    src={getUserAvatar(selectedActivity.comment_by || selectedActivity.owner)!}
                    alt={getUserDisplayName(selectedActivity.comment_by || selectedActivity.owner)}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium text-white">
                      {getUserInitials(selectedActivity.comment_by || selectedActivity.owner)}
                    </span>
                  </div>
                )}
                <div>
                  <p className="font-medium text-gray-900">
                    {getUserDisplayName(selectedActivity.comment_by || selectedActivity.owner)}
                  </p>
                  <p className="text-sm text-gray-500">
                    {selectedActivity.comment_email || selectedActivity.owner}
                  </p>
                </div>
              </div>

              {/* Activity Type */}
              <div>
                <label className="text-sm font-medium text-gray-700">Loại hoạt động</label>
                <div className="mt-1">
                  {(() => {
                    const typeInfo = getCommentTypeInfo(selectedActivity.comment_type);
                    const Icon = typeInfo.icon;
                    return (
                      <div className={`inline-flex items-center space-x-2 px-3 py-2 rounded-lg ${typeInfo.bgColor}`}>
                        <Icon className={`h-4 w-4 ${typeInfo.color}`} />
                        <span className={`text-sm font-medium ${typeInfo.color}`}>
                          {getCommentTypeLabel(selectedActivity.comment_type)}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Reference Document */}
              {selectedActivity.reference_doctype && selectedActivity.reference_name && (
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      {selectedActivity.reference_doctype === "Task" 
                        ? "Task" 
                        : selectedActivity.reference_doctype === "Event" 
                        ? "Cuộc họp" 
                        : "Tài liệu liên quan"}
                    </label>
                    <div className="mt-1 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
                      <div>
                        <p className="text-sm">
                          {selectedActivity.reference_doctype === "Task" ? (
                            <>
                              <span className="font-medium text-blue-900">
                                {selectedActivity.reference_name}
                              </span>
                              {taskDetails?.subject && (
                                <span className="text-xs text-blue-600 block mt-1">
                                  {taskDetails.subject}
                                </span>
                              )}
                            </>
                          ) : selectedActivity.reference_doctype === "Event" ? (
                            <>
                              <span className="font-medium text-blue-900">
                                {selectedActivity.reference_name}
                              </span>
                              {eventDetails?.subject && (
                                <span className="text-xs text-blue-600 block mt-1">
                                  {eventDetails.subject}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <span className="font-medium text-blue-900">{selectedActivity.reference_doctype}</span>
                              {": "}
                              <span className="text-blue-700">
                                {getReferenceName(selectedActivity.reference_doctype, selectedActivity.reference_name)}
                              </span>
                              <p className="text-xs text-blue-600 mt-1">ID: {selectedActivity.reference_name}</p>
                            </>
                          )}
                        </p>
                      </div>

                    </div>
                  </div>

                  {/* Project Info if Task */}
                  {selectedActivity.reference_doctype === "Task" && taskDetails?.project && (
                    <div>
                      <label className="text-sm font-medium text-gray-700">Dự án</label>
                      <div className="mt-1 p-3 bg-purple-50 border border-purple-200 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-purple-900">
                              {projectDetails?.project_name || taskDetails.project}
                            </p>
                            <p className="text-xs text-purple-600 mt-1">ID: {taskDetails.project}</p>
                          </div>
                          <button
                            onClick={() => {
                              setIsDialogOpen(false);
                              navigate(`/projects/${taskDetails.project}`);
                            }}
                            className="flex items-center space-x-1 px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm"
                          >
                            <FolderOpen className="h-4 w-4" />
                            <span>Xem dự án</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Event Info - Navigate to Meetings */}
                  {selectedActivity.reference_doctype === "Event" && eventDetails && (
                    <div>
                      <label className="text-sm font-medium text-gray-700">Cuộc họp</label>
                      <div className="mt-1 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="text-sm font-medium text-green-900">
                              {eventDetails.subject}
                            </p>
                            <div className="flex items-center space-x-2 mt-1">
                              <p className="text-xs text-green-600">ID: {selectedActivity.reference_name}</p>
                              {eventDetails.event_category && (
                                <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">
                                  {eventDetails.event_category}
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              setIsDialogOpen(false);
                              navigate(`/meetings/${selectedActivity.reference_name}`);
                            }}
                            className="flex items-center space-x-1 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                          >
                            <Calendar className="h-4 w-4" />
                            <span>Xem cuộc họp</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Subject */}
              {selectedActivity.subject && (
                <div>
                  <label className="text-sm font-medium text-gray-700">Tiêu đề</label>
                  <p className="mt-1 text-sm text-gray-900 p-3 bg-gray-50 rounded-lg">
                    {selectedActivity.subject}
                  </p>
                </div>
              )}

              {/* Content */}
              {selectedActivity.content && (
                <div>
                  <label className="text-sm font-medium text-gray-700">Nội dung</label>
                  <div 
                    className="mt-1 text-sm text-gray-900 p-3 bg-gray-50 rounded-lg prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: selectedActivity.content }}
                  />
                </div>
              )}

              {/* Metadata */}
              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                <div>
                  <label className="text-xs font-medium text-gray-500">Thời gian tạo</label>
                  <p className="text-sm text-gray-900 mt-1">
                    {format(new Date(selectedActivity.creation), "dd/MM/yyyy HH:mm:ss")}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Thời gian sửa</label>
                  <p className="text-sm text-gray-900 mt-1">
                    {format(new Date(selectedActivity.modified), "dd/MM/yyyy HH:mm:ss")}
                  </p>
                </div>
                {selectedActivity.ip_address && (
                  <div>
                    <label className="text-xs font-medium text-gray-500">Địa chỉ IP</label>
                    <p className="text-sm text-gray-900 mt-1">{selectedActivity.ip_address}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
