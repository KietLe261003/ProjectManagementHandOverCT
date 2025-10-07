# Hướng dẫn chuyển từ Mock Data sang Dữ liệu thực

## 🔧 Bước 1: Cài đặt DocType trong Frappe

### 1.1 Chạy lệnh migrate
```bash
# Di chuyển tới thư mục frappe-bench
cd /path/to/your/frappe-bench

# Cài đặt app todo (nếu chưa cài)
bench --site your-site.local install-app todo

# Migrate để tạo DocType mới
bench --site your-site.local migrate

# Clear cache
bench --site your-site.local clear-cache

# Restart
bench restart
```

### 1.2 Kiểm tra DocType đã được tạo
```bash
# Kiểm tra bảng database
bench --site your-site.local console
>>> frappe.db.sql("SHOW TABLES LIKE 'tabUser Note'")
```

## 🔄 Bước 2: Cập nhật Service để sử dụng API thực

Khi DocType đã được cài đặt, cập nhật file `userNoteService.ts`:

```typescript
import { 
  useFrappeGetDocList, 
  useFrappeGetDoc, 
  useFrappeCreateDoc, 
  useFrappeUpdateDoc, 
  useFrappeDeleteDoc, 
  useFrappeAuth 
} from 'frappe-react-sdk';
import { useMemo } from 'react';
import type { UserNote } from '@/types/UserNote';

// Get all notes for current user - REAL API VERSION
export const useUserNotes = () => {
  const { currentUser } = useFrappeAuth();
  
  const { data: notes, isLoading, error, mutate } = useFrappeGetDocList<UserNote>(
    'User Note',
    {
      fields: [
        'name', 'title', 'content', 'note_type', 'user',
        'date_created', 'tags', 'is_private', 'priority',
        'creation', 'modified'
      ],
      filters: [['user', '=', currentUser || '']],
      orderBy: { field: 'date_created', order: 'desc' },
      limit: 0
    },
    currentUser ? 'user-notes' : null
  );

  return { 
    notes: notes || [], 
    isLoading, 
    error, 
    mutate 
  };
};

// Create new note - REAL API VERSION
export const useCreateUserNote = () => {
  const { createDoc, loading: isCreating, error } = useFrappeCreateDoc();

  const createNote = async (noteData: Omit<UserNote, 'name' | 'creation' | 'modified'>) => {
    return await createDoc('User Note', noteData);
  };

  return {
    createNote,
    isCreating,
    error
  };
};

// Update existing note - REAL API VERSION
export const useUpdateUserNote = () => {
  const { updateDoc, loading: isUpdating, error } = useFrappeUpdateDoc();

  const updateNote = async (noteName: string, noteData: Partial<UserNote>) => {
    return await updateDoc('User Note', noteName, noteData);
  };

  return {
    updateNote,
    isUpdating,
    error
  };
};

// Delete note - REAL API VERSION
export const useDeleteUserNote = () => {
  const { deleteDoc, loading: isDeleting, error } = useFrappeDeleteDoc();

  const deleteNote = async (noteName: string) => {
    return await deleteDoc('User Note', noteName);
  };

  return {
    deleteNote,
    isDeleting,
    error
  };
};

// Các hàm utility không thay đổi...
export const formatNoteDate = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - date.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    return 'Hôm nay';
  } else if (diffDays === 2) {
    return 'Hôm qua';
  } else if (diffDays <= 7) {
    return `${diffDays - 1} ngày trước`;
  } else {
    return date.toLocaleDateString('vi-VN');
  }
};

export const getNotePriorityColor = (priority: string): string => {
  switch (priority) {
    case 'Urgent':
      return 'text-red-600 bg-red-50 border-red-200';
    case 'High':
      return 'text-orange-600 bg-orange-50 border-orange-200';
    case 'Medium':
      return 'text-blue-600 bg-blue-50 border-blue-200';
    case 'Low':
      return 'text-gray-600 bg-gray-50 border-gray-200';
    default:
      return 'text-gray-600 bg-gray-50 border-gray-200';
  }
};

export const getNoteTypeIcon = (noteType: string): string => {
  switch (noteType) {
    case 'Meeting':
      return '🏢';
    case 'Task':
      return '✅';
    case 'Idea':
      return '💡';
    case 'Reminder':
      return '⏰';
    case 'General':
    default:
      return '📝';
  }
};
```

## 🧪 Bước 3: Test với dữ liệu thực

1. Restart development server
```bash
cd frontend
npm run dev
```

2. Mở giao diện và thử tạo ghi chú mới
3. Kiểm tra trong database:
```bash
bench --site your-site.local console
>>> frappe.get_all('User Note', fields=['*'])
```

## 🚨 Troubleshooting

### Lỗi "DocType 'User Note' không tồn tại"
- Chạy lại `bench migrate`
- Kiểm tra file `user_note.json` có đúng format không
- Restart Frappe: `bench restart`

### Lỗi Permission Denied
- Kiểm tra User Role trong DocType permissions
- Đảm bảo user có quyền truy cập

### API không trả về dữ liệu
- Kiểm tra console trong browser
- Verify user đã login và có currentUser
- Check network tab để xem API calls

## 📋 Current Status

✅ **Hoàn thành:**
- UI components với mock data
- Form validation và UX
- Search, filter, sort functionality
- TypeScript interfaces
- DocType definition files

⏳ **Đang chờ:**
- DocType installation trong Frappe
- Real API integration

🎯 **Kế hoạch tiếp theo:**
1. Install DocType trong Frappe backend
2. Switch từ mock sang real API
3. Test full functionality
4. Deploy to production