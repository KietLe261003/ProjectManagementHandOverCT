import React, { useState, useEffect } from 'react';
import { useCreateUserNote, useUpdateUserNote } from '@/services/userNoteService';
import { useFrappeAuth } from 'frappe-react-sdk';
import type { UserNote } from '@/types/UserNote';

// Helper to format date to 'YYYY-MM-DD HH:mm:ss'
function formatDateToMySQL(dt: Date) {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
}
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/utils/toastUtils';
import { Save, X } from 'lucide-react';

interface NoteFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  editingNote?: UserNote | null;
  onSuccess?: () => void;
}

export const NoteFormDialog: React.FC<NoteFormDialogProps> = ({
  isOpen,
  onClose,
  editingNote,
  onSuccess
}) => {
  const { currentUser } = useFrappeAuth();
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    note_type: 'General' as UserNote['note_type'],
    tags: '',
    is_private: 1,
    priority: 'Medium' as UserNote['priority']
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const { createNote, isCreating } = useCreateUserNote();
  const { updateNote, isUpdating } = useUpdateUserNote();

  const isEditing = !!editingNote;
  const isSubmitting = isCreating || isUpdating;

  // Reset form when dialog opens/closes or editing note changes
  useEffect(() => {
    if (isOpen) {
      if (editingNote) {
        setFormData({
          title: editingNote.title || '',
          content: editingNote.content || '',
          note_type: editingNote.note_type || 'General',
          tags: editingNote.tags || '',
          is_private: editingNote.is_private || 1,
          priority: editingNote.priority || 'Medium'
        });
      } else {
        setFormData({
          title: '',
          content: '',
          note_type: 'General',
          tags: '',
          is_private: 1,
          priority: 'Medium'
        });
      }
      setErrors({});
    }
  }, [isOpen, editingNote]);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Tiêu đề là bắt buộc';
    }

    if (!formData.content.trim()) {
      newErrors.content = 'Nội dung là bắt buộc';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      const noteData = {
        ...formData,
        user: currentUser || '',
        date_created: formatDateToMySQL(new Date())
      };

      if (isEditing && editingNote?.name) {
        await updateNote(editingNote.name, noteData);
        toast.success('Đã cập nhật ghi chú thành công');
      } else {
        await createNote(noteData);
        toast.success('Đã tạo ghi chú mới thành công');
      }

      onSuccess?.();
      onClose();
    } catch (error: any) {
      console.error('Error saving note:', error);
      toast.error(error.message || 'Lỗi khi lưu ghi chú');
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>📝</span>
            {isEditing ? 'Chỉnh sửa ghi chú' : 'Tạo ghi chú mới'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Basic Information */}
          <Card>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="title">
                    Tiêu đề <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    placeholder="Nhập tiêu đề ghi chú..."
                    className={errors.title ? 'border-red-500' : ''}
                  />
                  {errors.title && (
                    <p className="text-sm text-red-600">{errors.title}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="note_type">Loại ghi chú</Label>
                  <select
                    id="note_type"
                    value={formData.note_type}
                    onChange={(e) => handleInputChange('note_type', e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="General">Ghi chú chung</option>
                    <option value="Meeting">Ghi chú họp</option>
                    <option value="Task">Ghi chú công việc</option>
                    <option value="Idea">Ý tưởng</option>
                    <option value="Reminder">Nhắc nhở</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="priority">Độ ưu tiên</Label>
                  <select
                    id="priority"
                    value={formData.priority}
                    onChange={(e) => handleInputChange('priority', e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="Low">Thấp</option>
                    <option value="Medium">Trung bình</option>
                    <option value="High">Cao</option>
                    <option value="Urgent">Khẩn cấp</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tags">Tags</Label>
                  <Input
                    id="tags"
                    value={formData.tags}
                    onChange={(e) => handleInputChange('tags', e.target.value)}
                    placeholder="tag1, tag2, tag3..."
                  />
                  <p className="text-xs text-gray-500">
                    Phân cách bằng dấu phẩy để thêm nhiều tag
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_private"
                  checked={formData.is_private === 1}
                  onChange={(e) => handleInputChange('is_private', e.target.checked ? 1 : 0)}
                  className="rounded"
                />
                <Label htmlFor="is_private" className="text-sm">
                  Ghi chú riêng tư (chỉ mình tôi có thể xem)
                </Label>
              </div>
            </CardContent>
          </Card>

          {/* Content */}
          <Card>
            <CardContent className="pt-4">
              <div className="space-y-2">
                <Label htmlFor="content">
                  Nội dung <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="content"
                  value={formData.content}
                  onChange={(e) => handleInputChange('content', e.target.value)}
                  placeholder="Nhập nội dung ghi chú..."
                  rows={10}
                  className={`resize-none ${errors.content ? 'border-red-500' : ''}`}
                />
                {errors.content && (
                  <p className="text-sm text-red-600">{errors.content}</p>
                )}
                <p className="text-xs text-gray-500">
                  Bạn có thể sử dụng định dạng văn bản thông thường
                </p>
              </div>
            </CardContent>
          </Card>

          <DialogFooter className="gap-2">
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleClose}
              disabled={isSubmitting}
            >
              <X className="h-4 w-4 mr-1" />
              Hủy
            </Button>
            <Button 
              type="submit" 
              disabled={isSubmitting}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Save className="h-4 w-4 mr-1" />
              {isSubmitting 
                ? (isEditing ? 'Đang cập nhật...' : 'Đang tạo...') 
                : (isEditing ? 'Cập nhật' : 'Tạo ghi chú')
              }
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};