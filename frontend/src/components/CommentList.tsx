import React, { useState } from "react";
import { useFrappeGetDocList, useFrappePostCall } from "frappe-react-sdk";
import type { Comment } from "@/types/Core/Comment";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useCurrentUser, useUsers } from "@/services";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";

interface CommentListProps {
  referenceDoctype: string;
  referenceName: string;
  className?: string;
}

const CommentList: React.FC<CommentListProps> = ({
  referenceDoctype,
  referenceName,
  className = "",
}) => {
  // State cho add comment form
  const [isAddingComment, setIsAddingComment] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Get current user để hiển thị avatar chính xác
  const { currentUser } = useCurrentUser();

  // Get all users to display proper names in comments
  const { data: users } = useUsers();

  const {
    data: comments,
    isLoading,
    error,
    mutate: refreshComments,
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
      "published",
      "seen",
    ],
    filters: [
      ["reference_doctype", "=", referenceDoctype],
      ["reference_name", "=", referenceName],
    ],
    orderBy: {
      field: "creation",
      order: "desc",
    },
  });

  // Hook để tạo comment mới
  const { call: createComment } = useFrappePostCall(
    "frappe.desk.form.utils.add_comment"
  );

  // Handle submit comment
  const handleSubmitComment = async () => {
    if (!newComment.trim()) {
      toast.error("Please enter a comment");
      return;
    }

    setIsSubmitting(true);
    try {
      await createComment({
        reference_doctype: referenceDoctype,
        reference_name: referenceName,
        content: newComment,
        comment_email: "",
        comment_by: "",
        comment_type: "Comment",
      });

      // Reset form
      setNewComment("");
      setIsAddingComment(false);

      // Refresh comments list
      await refreshComments();

      toast.success("Comment added successfully");
    } catch (error) {
      console.error("Error adding comment:", error);
      toast.error("Failed to add comment");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get user display name from email/username
  const getUserDisplayName = (userEmail: string) => {
    if (!userEmail) return "Unknown User";
    if (userEmail === "Administrator") return "Administrator";

    const user = users?.find(
      (u) => u.email === userEmail || u.name === userEmail
    );
    if (user) {
      // Return full_name if available, otherwise construct from first_name and last_name
      if (user.full_name) return user.full_name;
      if (user.first_name && user.last_name)
        return `${user.first_name} ${user.last_name}`;
      if (user.first_name) return user.first_name;
    }

    // Fallback to email if no user found or no name available
    return userEmail;
  };

  // Format date to match the design (e.g., "36 minutes ago")
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffMinutes = Math.floor(diffTime / (1000 * 60));
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMinutes < 60) {
      return `${diffMinutes} minutes ago`;
    } else if (diffHours < 24) {
      return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
    } else if (diffDays < 7) {
      return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
    } else if (diffDays < 30) {
      const weeks = Math.floor(diffDays / 7);
      return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
    } else {
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
  };

  // Get initials for avatar
  const getInitials = (userEmail: string) => {
    const displayName = getUserDisplayName(userEmail);
    if (!displayName || displayName === "Unknown User") return "U";
    return displayName
      .split(" ")
      .map((word: string) => word.charAt(0))
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // Get avatar color based on user
  const getAvatarColor = (userName: string) => {
    if (!userName) return "bg-gray-200 text-gray-600";

    // Check if this is the current user
    if (userName === currentUser) {
      return "bg-green-100 text-green-600";
    }

    // Generate color based on user name
    const colors = [
      "bg-blue-100 text-blue-600",
      "bg-purple-100 text-purple-600",
      "bg-orange-100 text-orange-600",
      "bg-pink-100 text-pink-600",
      "bg-indigo-100 text-indigo-600",
      "bg-teal-100 text-teal-600",
    ];

    let hash = 0;
    for (let i = 0; i < userName.length; i++) {
      hash = userName.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % colors.length;
    return colors[index];
  };

  if (isLoading) {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`text-center p-8 text-red-600 ${className}`}>
        <p>Error loading comments: {error.message}</p>
      </div>
    );
  }

  if (!comments || comments.length === 0) {
    return (
      <div className={`text-center p-8 text-gray-500 ${className}`}>
        <MessageCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <p>No comments found for this {referenceDoctype.toLowerCase()}.</p>
      </div>
    );
  }

  return (
    <div className={`${className} p-4`}>
      {/* Comments Header */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Comments</h3>

        {/* Simple Comment Input (like in the image) */}
        {!isAddingComment && (
          <div className="flex items-start space-x-3">
            {/* Current User Avatar */}
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center ${getAvatarColor(
                currentUser || ""
              )}`}
            >
              <span className="text-sm font-medium">
                {getInitials(currentUser || "A")}
              </span>
            </div>
            {/* Simple input that triggers the form */}
            <div
              className="flex-1 p-3 border border-gray-200 rounded-lg bg-gray-50 cursor-text text-gray-500 hover:bg-gray-100 transition-colors"
              onClick={() => setIsAddingComment(true)}
            >
              Type a reply / comment
            </div>
          </div>
        )}

        {/* Add Comment Form */}
        {isAddingComment && (
          <div className="border border-gray-200 rounded-lg p-4 bg-white">
            <div className="flex items-start space-x-3">
              {/* Current User Avatar */}
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center ${getAvatarColor(
                  currentUser || ""
                )}`}
              >
                <span className="text-sm font-medium">
                  {getInitials(currentUser || "A")}
                </span>
              </div>
              <div className="flex-1 space-y-3">
                <textarea
                  value={newComment}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setNewComment(e.target.value)
                  }
                  placeholder="Type a reply / comment"
                  className="w-full min-h-[100px] resize-none p-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  rows={4}
                  autoFocus
                />
                <div className="flex items-center gap-2 justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsAddingComment(false);
                      setNewComment("");
                    }}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSubmitComment}
                    disabled={isSubmitting || !newComment.trim()}
                    className="flex items-center gap-2"
                  >
                    {isSubmitting && (
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    )}
                    {isSubmitting ? "Commenting..." : "Comment"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Activity Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Activity</h3>
        </div>

        {/* Comments List */}
        <div className="space-y-4">
          {comments && comments.length > 0 ? (
            comments.map((comment) => (
              <div
                key={comment.name}
                className="flex items-start space-x-3 py-2"
              >
                {/* Comment Type Icon */}
                <div className="w-4 h-4 mt-1 text-gray-400">
                  <MessageCircle className="w-4 h-4" />
                </div>

                {/* Comment Content */}
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-1">
                    {/* User Avatar */}
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center ${getAvatarColor(
                        comment.comment_by || comment.owner || ""
                      )}`}
                    >
                      <span className="text-sm font-medium">
                        {getInitials(
                          comment.comment_by || comment.owner || "U"
                        )}
                      </span>
                    </div>

                    {/* User Name */}
                    <span className="text-sm font-medium text-gray-900">
                      {getUserDisplayName(
                        comment.comment_by || comment.owner || ""
                      )}
                    </span>

                    {/* Comment Type Badge */}
                    <span className="text-sm text-gray-500">commented</span>

                    {/* Time */}
                    <span className="text-sm text-gray-400">
                      · {formatDate(comment.creation)}
                    </span>

                    {/* Edit button */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-gray-400 hover:text-gray-600 p-0 h-auto"
                    >
                      Edit
                    </Button>

                    {/* More options */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-gray-400 hover:text-gray-600 p-0 h-auto"
                    >
                      ...
                    </Button>
                  </div>

                  {/* Comment Content */}
                  {comment.content && (
                    <div className="text-sm text-gray-700 leading-relaxed ml-11">
                      {comment.content.includes("<") ? (
                        <div
                          dangerouslySetInnerHTML={{
                            __html: comment.content,
                          }}
                          className="prose prose-sm max-w-none"
                        />
                      ) : (
                        <p>{comment.content}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-gray-500">
              <MessageCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>
                No comments found for this {referenceDoctype.toLowerCase()}.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommentList;
