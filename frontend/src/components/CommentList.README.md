# CommentList Component

Component hiển thị danh sách comment dựa trên Reference Document Type và Reference Name.

## Features

- ✅ Hiển thị danh sách comment theo Reference Document Type và Reference Name
- ✅ Hỗ trợ tất cả các loại comment type (Comment, Like, Info, Label, v.v.)
- ✅ Icons tương ứng với từng loại comment
- ✅ Hiển thị thông tin người comment, thời gian, subject, content
- ✅ Hỗ trợ HTML content với dangerouslySetInnerHTML
- ✅ Badge để phân biệt loại comment
- ✅ Loading và error states
- ✅ Responsive design
- ✅ Empty state khi không có comment

## Usage

```tsx
import { CommentList } from '@/components';

// Example usage
<CommentList 
  referenceDoctype="Project" 
  referenceName="PRJ-001" 
  className="bg-white rounded-lg shadow p-6"
/>
```

## Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `referenceDoctype` | `string` | ✅ | Loại document (ví dụ: "Project", "Task", "SubTask") |
| `referenceName` | `string` | ✅ | Tên của document cụ thể |
| `className` | `string` | ❌ | CSS classes tùy chỉnh |

## Comment Types Supported

Component hỗ trợ tất cả các loại comment type theo interface Comment:

- `Comment` - Comment thông thường 💬
- `Like` - Lượt thích ❤️  
- `Info` - Thông tin ℹ️
- `Label` - Nhãn 🏷️
- `Workflow` - Workflow 🌿
- `Created` - Tạo mới ➕
- `Submitted` - Gửi ✅
- `Cancelled` - Hủy bỏ ❌
- `Updated` - Cập nhật ✏️
- `Deleted` - Xóa 🗑️
- `Assigned` - Phân công 👤
- `Assignment Completed` - Hoàn thành phân công ✔️
- `Attachment` - Đính kèm 📎
- `Attachment Removed` - Xóa đính kèm 📎
- `Shared` - Chia sẻ 🔗
- `Unshared` - Ngừng chia sẻ 🔗
- `Bot` - Bot 🤖
- `Relinked` - Liên kết lại 🔗
- `Edit` - Chỉnh sửa ✏️

## Examples

### 1. Project Comments
```tsx
<CommentList 
  referenceDoctype="Project" 
  referenceName="MY-PROJECT-001" 
/>
```

### 2. Task Comments
```tsx
<CommentList 
  referenceDoctype="Task" 
  referenceName="TASK-001" 
/>
```

### 3. SubTask Comments
```tsx
<CommentList 
  referenceDoctype="SubTask" 
  referenceName="SUB-TASK-001" 
/>
```

### 4. Custom Styling
```tsx
<CommentList 
  referenceDoctype="Project" 
  referenceName="PRJ-001"
  className="max-w-2xl mx-auto bg-gray-50 p-4 rounded-xl"
/>
```

## Component Structure

```
CommentList/
├── Avatar (circle với initials)
├── Header 
│   ├── Tên người comment
│   ├── Badge với icon + comment type
│   └── Thời gian comment
├── Subject (nếu có)
├── Content (hỗ trợ HTML)
└── Status badges (Published, Seen)
```

## API Integration

Component sử dụng `useFrappeGetDocList` để fetch dữ liệu từ Frappe với:

- **DocType**: `Comment`
- **Filters**: 
  - `reference_doctype` = props.referenceDoctype
  - `reference_name` = props.referenceName
- **Order**: Theo `creation` desc (mới nhất trước)
- **Fields**: name, creation, modified, owner, comment_type, comment_by, subject, content, published, seen

## Styling

Component sử dụng Tailwind CSS và shadcn/ui components:
- `Card` cho container
- `Badge` cho comment types
- `LoadingSpinner` cho loading state
- Custom avatar với initials

## Dependencies

- `frappe-react-sdk`: Để fetch data
- `@/components/ui/card`: UI Card component
- `@/components/ui/badge`: UI Badge component  
- `@/components/LoadingSpinner`: Loading component
- `lucide-react`: Icons
- `@/types/Core/Comment`: TypeScript interface