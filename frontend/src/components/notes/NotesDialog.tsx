import React, { useState, useMemo } from "react";
import {
  useFilteredUserNotes,
  useDeleteUserNote,
  formatNoteDate,
  getNotePriorityColor,
  getNoteTypeIcon,
} from "@/services/userNoteService";
import type { UserNote } from "@/types/UserNote";
import {  DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/utils/toastUtils";
import {
  Trash2,
  Edit,
  Plus,
  Search,
  Filter,
  Calendar,
  Tag,
} from "lucide-react";
import { NoteFormDialog } from "@/components/notes/NoteFormDialog";
import {
  WideDialog,
  WideDialogContent,
  WideDialogHeader,
} from "../ui/wide-dialog";

interface NotesDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotesDialog: React.FC<NotesDialogProps> = ({
  isOpen,
  onClose,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedType, setSelectedType] = useState<string>("All");
  const [selectedPriority, setSelectedPriority] = useState<string>("All");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<UserNote | null>(null);
  const [selectedNote, setSelectedNote] = useState<UserNote | null>(null);

  const { notes, isLoading, error, mutate } = useFilteredUserNotes(
    selectedType === "All" ? undefined : selectedType,
    searchTerm,
    selectedPriority === "All" ? undefined : selectedPriority
  );

  const { deleteNote, isDeleting } = useDeleteUserNote();

  const noteTypes = [
    { value: "All", label: "Tất cả" },
    { value: "General", label: "Ghi chú chung" },
    { value: "Meeting", label: "Cuộc họp" },
    { value: "Task", label: "Công việc" },
    { value: "Idea", label: "Ý tưởng" },
    { value: "Reminder", label: "Nhắc nhở" },
  ];
  const priorities = ["All", "Low", "Medium", "High", "Urgent"];

  // Filter notes by search term (client-side for better UX)
  const filteredNotes = useMemo(() => {
  if (!notes) return [];

  const searchLower = searchTerm.toLowerCase();

  return notes.filter((note) => {
    const matchSearch =
      !searchTerm ||
      note.title.toLowerCase().includes(searchLower) ||
      note.content.toLowerCase().includes(searchLower) ||
      note.tags?.toLowerCase().includes(searchLower);

    const matchType =
      selectedType === "All" || note.note_type === selectedType;

    const matchPriority =
      selectedPriority === "All" || note.priority === selectedPriority;

    return matchSearch && matchType && matchPriority;
  });
}, [notes, searchTerm, selectedType, selectedPriority]);

  const handleDeleteNote = async (noteId: string) => {
    if (window.confirm("Bạn có chắc chắn muốn xóa ghi chú này?")) {
      try {
        await deleteNote(noteId);
        toast.success("Đã xóa ghi chú thành công");
        mutate();
        if (selectedNote?.name === noteId) {
          setSelectedNote(null);
        }
      } catch (error) {
        console.error("Error deleting note:", error);
        toast.error("Lỗi khi xóa ghi chú");
      }
    }
  };

  const handleEditNote = (note: UserNote) => {
    setEditingNote(note);
    setIsCreateOpen(true);
  };

  const handleCreateSuccess = () => {
    mutate();
    setIsCreateOpen(false);
    setEditingNote(null);
  };

  const renderNotePreview = (content: string, maxLength: number = 100) => {
    // Strip HTML tags for preview
    const textContent = content.replace(/<[^>]*>/g, "");
    return textContent.length > maxLength
      ? textContent.substring(0, maxLength) + "..."
      : textContent;
  };

  const renderNoteList = () => (
    <div className="space-y-3 max-h-[65vh] max-w-full overflow-y-auto">
      {filteredNotes.map((note) => (
        <Card
          key={note.name}
          className={`cursor-pointer transition-all hover:shadow-md ${
            selectedNote?.name === note.name ? "ring-2 ring-blue-500" : ""
          }`}
          onClick={() => setSelectedNote(note)}
        >
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg">
                  {getNoteTypeIcon(note.note_type)}
                </span>
                <CardTitle className="text-sm font-medium line-clamp-1">
                  {note.title}
                </CardTitle>
              </div>
              <div className="flex items-center gap-1">
                <Badge
                  variant="outline"
                  className={`text-xs ${getNotePriorityColor(note.priority)}`}
                >
                  {note.priority}
                </Badge>
                <div className="flex gap-1 ml-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEditNote(note);
                    }}
                  >
                    <Edit className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-red-500 hover:text-red-700"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteNote(note.name!);
                    }}
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm text-gray-600 line-clamp-2 mb-2">
              {renderNotePreview(note.content)}
            </p>
            <div className="flex items-center justify-between text-xs text-gray-500">
              <div className="flex items-center gap-2">
                <Calendar className="h-3 w-3" />
                <span>{formatNoteDate(note.date_created)}</span>
              </div>
              {note.tags && (
                <div className="flex items-center gap-1">
                  <Tag className="h-3 w-3" />
                  <span className="line-clamp-1">{note.tags}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
      {filteredNotes.length === 0 && !isLoading && (
        <div className="text-center py-8 text-gray-500">
          <div className="text-4xl mb-2">📝</div>
          <p>Không có ghi chú nào</p>
          <p className="text-sm">Tạo ghi chú đầu tiên của bạn!</p>
        </div>
      )}
    </div>
  );

  const renderNoteDetail = () => {
    if (!selectedNote) return null;

    return (
      <div className="space-y-4 max-w-full">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <span>{getNoteTypeIcon(selectedNote.note_type)}</span>
              {selectedNote.title}
            </h3>
            <div className="flex items-center gap-2 text-sm text-gray-500 mt-1">
              <Calendar className="h-4 w-4" />
              <span>{formatNoteDate(selectedNote.date_created)}</span>
              <Badge
                variant="outline"
                className={`ml-2 ${getNotePriorityColor(
                  selectedNote.priority
                )}`}
              >
                {selectedNote.priority}
              </Badge>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleEditNote(selectedNote)}
            >
              <Edit className="h-4 w-4 mr-1" />
              Sửa
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-red-500 hover:text-red-700"
              onClick={() => handleDeleteNote(selectedNote.name!)}
              disabled={isDeleting}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Xóa
            </Button>
          </div>
        </div>

        <div className="border-t pt-4 max-w-[1050px] max-h-[500px] overflow-y-auto whitespace-pre-wrap">
          <span>{selectedNote.content}</span>
        </div>

        {selectedNote.tags && (
          <div className="border-t pt-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Tag className="h-4 w-4 text-gray-500" />
              {selectedNote.tags.split(",").map((tag, index) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {tag.trim()}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <WideDialog open={isOpen} onOpenChange={onClose}>
        <WideDialogContent className=" max-h-[90vh] overflow-hidden">
          <WideDialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span>📚</span>
              Ghi chú của tôi
            </DialogTitle>
          </WideDialogHeader>

          <div className="flex flex-col w-full h-full space-y-4">
            {/* Controls */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setIsCreateOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tạo ghi chú mới
                </Button>
                <div className="flex items-center gap-2 ml-auto">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Tìm kiếm ghi chú..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 w-64"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-gray-500" />
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                >
                  {noteTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedPriority}
                  onChange={(e) => setSelectedPriority(e.target.value)}
                  className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                >
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
                {(selectedType !== "All" ||
                  selectedPriority !== "All" ||
                  searchTerm) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedType("All");
                      setSelectedPriority("All");
                      setSearchTerm("");
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                )}
              </div>
            </div>

            {/* Content */}
            <div className="grid grid-cols-10 gap-4 flex-1 min-h-0">
              {/* Note List */}
              <div className="col-span-2 overflow-hidden">
                <h4 className="font-medium mb-3 text-gray-700">
                  Danh sách ghi chú ({filteredNotes.length})
                </h4>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  </div>
                ) : error ? (
                  <div className="text-center py-8 text-red-500">
                    <p>Lỗi khi tải ghi chú: {String(error)}</p>
                  </div>
                ) : (
                  renderNoteList()
                )}
              </div>

              {/* Note Detail */}
              <div className="col-span-8 border-l pl-4 overflow-auto">
                <h4 className="font-medium mb-3 text-gray-700">
                  Chi tiết ghi chú
                </h4>
                {selectedNote ? (
                  renderNoteDetail()
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">
                    <div className="text-center">
                      <div className="text-4xl mb-2">👈</div>
                      <p>Chọn một ghi chú để xem chi tiết</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </WideDialogContent>
      </WideDialog>

      {/* Create/Edit Note Dialog */}
      <NoteFormDialog
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingNote(null);
        }}
        editingNote={editingNote}
        onSuccess={handleCreateSuccess}
      />
    </>
  );
};
