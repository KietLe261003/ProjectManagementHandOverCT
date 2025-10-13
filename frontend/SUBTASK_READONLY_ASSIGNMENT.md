# Task & SubTask Read-Only Assignment and Phase in All Task Views

## Yêu cầu

Trong **TẤT CẢ các giao diện** TasksPage (UserTasksView, LeaderTasksView, AdminTasksView):

### SubTask:
- ✅ Khi edit SubTask, trường "Assign To" chỉ hiển thị **tên người được assign**
- ✅ Trường "Assign To" là **Read-Only** (không cho phép sửa)

### Task:
- ✅ Khi edit Task, trường "Phase" chỉ hiển thị **tên Phase hiện tại**
- ✅ Trường "Phase" là **Read-Only** (không cho phép sửa)
- ✅ Trường "Assign To" chỉ hiển thị **tên người được assign**
- ✅ Trường "Assign To" là **Read-Only** (không cho phép sửa)

- ✅ Áp dụng cho **TẤT CẢ views**: User, Leader, và Admin
- ✅ Chỉ có thể edit Phase và Assignment từ **Project Page** (trang chi tiết dự án)

## Lý do

Trong TasksPage (User/Leader/Admin views):
- ✅ Xem thông tin Task/SubTask được assign
- ✅ Sửa status, priority, description, dates của Task/SubTask
- ❌ **KHÔNG được thay đổi assignment** của Task/SubTask
- ❌ **KHÔNG được thay đổi phase** của Task

### Tại sao Read-Only?

1. **TasksPage là TODO list** - Trang này dành cho **theo dõi và cập nhật công việc được giao**, không phải để phân công
2. **Phase và Assignment** là quyết định của **Project Manager/Owner**, được set từ **Project Page**
3. **Tránh conflict** - Người được assign không nên tự đổi assignment hoặc phase
4. **Clear workflow**:
   - **Project Page** → Planning, phân phase, assign tasks
   - **Tasks Page** → Làm việc, cập nhật status, progress, notes

→ Phase và Assignment chỉ được edit từ **Project Page** (trang chi tiết dự án)
→ TasksPage chỉ cho phép cập nhật **progress và status** của tasks đã được assign

## Giải pháp đã triển khai

### 1. **EditTask.tsx** - Thêm prop `readOnlyPhaseAndAssignment`

#### Interface Props
```typescript
interface EditTaskProps {
  task: any;
  projectName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  readOnlyPhaseAndAssignment?: boolean; // NEW: Make phase and assignment fields read-only
}
```

#### Fetch User Info
```typescript
// Get current assignment from ToDo
const currentAssignment = existingToDos?.[0]?.allocated_to || '';

// Fetch assigned user info for read-only display
const { data: assignedUserData } = useFrappeGetDocList('User', {
  fields: ['name', 'full_name', 'email'],
  filters: [['name', '=', currentAssignment || '__no_user__']],
  limit: 1
});
const assignedUserInfo = assignedUserData?.[0];
```

#### Conditional UI Rendering - Assignment
```tsx
{/* Assign To */}
<div className="space-y-2">
  <Label htmlFor="assign_to">Assign To</Label>
  {readOnlyPhaseAndAssignment ? (
    // Read-only display
    <div className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-700">
      {assignedUserInfo 
        ? `${assignedUserInfo.full_name || assignedUserInfo.name}${assignedUserInfo.email ? ` (${assignedUserInfo.email})` : ''}`
        : currentAssignment || 'Chưa có người được giao'
      }
    </div>
  ) : (
    // Editable dropdown
    <select ...>...</select>
  )}
</div>
```

#### Conditional UI Rendering - Phase
```tsx
{/* Phase Selection Field */}
<div className="space-y-2">
  <Label htmlFor="selectedPhase">Project Phase *</Label>
  {readOnlyPhaseAndAssignment ? (
    // Read-only display
    <div className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-700">
      {currentTaskPhase ? (
        (() => {
          const phase = projectPhases?.find((p: any) => p.name === currentTaskPhase);
          return phase ? `${phase.subject}${phase.status ? ` (${phase.status})` : ''}` : currentTaskPhase;
        })()
      ) : 'Chưa có Phase'}
    </div>
  ) : (
    // Editable dropdown
    <select ...>...</select>
  )}
</div>
```

#### Skip Assignment and Phase Logic on Save
```typescript
// Handle assignment changes only if not read-only
if (!readOnlyPhaseAndAssignment) {
  const previousAssignment = currentAssignment;
  const newAssignment = formData.assign_to;
  
  if (previousAssignment !== newAssignment) {
    // Remove old assignment / Create new assignment
    ...
  }
}

// Handle phase changes only if not read-only
if (!readOnlyPhaseAndAssignment) {
  const newPhase = formData.selectedPhase;
  
  if (currentTaskPhase !== newPhase) {
    // Remove from old phase / Add to new phase
    ...
  }
}
```

### 2. **EditSubTask.tsx** - Thêm prop `readOnlyAssignment`

#### Interface Props
```typescript
interface EditSubTaskProps {
  subtask: any;
  projectName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  readOnlyAssignment?: boolean; // NEW: Make assignment field read-only
}
```

#### Fetch User Info
```typescript
// Get current assignment from ToDo
const currentAssignment = existingToDos?.[0]?.allocated_to || '';

// Fetch user info for read-only display
const { data: assignedUserData } = useFrappeGetDocList('User', {
  fields: ['name', 'full_name', 'email'],
  filters: [['name', '=', currentAssignment || '__no_user__']],
  limit: 1
});
const assignedUserInfo = assignedUserData?.[0];
```

#### Conditional UI Rendering
```tsx
{/* Assignment */}
<div className="space-y-2">
  <Label htmlFor="assign_to">Assign To</Label>
  {readOnlyAssignment ? (
    // Read-only display - show assigned user's name
    <div className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-700">
      {assignedUserInfo 
        ? `${assignedUserInfo.full_name || assignedUserInfo.name}${assignedUserInfo.email ? ` (${assignedUserInfo.email})` : ''}`
        : currentAssignment || 'Chưa có người được giao'
      }
    </div>
  ) : (
    // Editable dropdown (existing code)
    <select ...>
      {/* dropdown options */}
    </select>
  )}
</div>
```

#### Skip Assignment Logic on Save
```typescript
// Handle assignment changes only if not read-only
if (!readOnlyAssignment) {
  const previousAssignment = currentAssignment;
  const newAssignment = assign_to;
  
  // Remove old assignment
  if (previousAssignment && previousAssignment !== newAssignment) {
    const oldToDo = existingToDos?.find(todo => todo.allocated_to === previousAssignment);
    if (oldToDo) {
      await unassignSubTask(oldToDo.name);
    }
  }
  
  // Create new assignment
  if (newAssignment && newAssignment !== previousAssignment) {
    await assignSubTask(subtask.name, newAssignment);
  }
}
```

### 3. **TasksPage.tsx** - Pass props as always true

```tsx
{/* Edit Task Modal */}
<EditTask
  task={transformTaskForEdit(selectedTaskForEdit)}
  projectName={selectedTaskForEdit?.projectId || selectedTaskForEdit?.project || ''}
  isOpen={editModalOpen}
  onClose={handleModalClose}
  onSuccess={handleModalSuccess}
  readOnlyPhaseAndAssignment={true} // ✅ ALWAYS TRUE in TasksPage
/>

{/* Edit SubTask Modal */}
<EditSubTask
  subtask={transformSubTaskForEdit(selectedSubTaskForEdit)}
  projectName={selectedSubTaskForEdit?.project || ''}
  isOpen={editSubTaskModalOpen}
  onClose={handleSubTaskModalClose}
  onSuccess={handleModalSuccess}
  readOnlyAssignment={true} // ✅ ALWAYS TRUE in TasksPage
/>
```

**Note:** TasksPage luôn set `readOnly = true`. Để edit Phase và Assignment, cần vào **Project Page**.

## Behavior per View

### 🔵 User View (`currentView === 'user'`)
**Task:**
- `readOnlyPhaseAndAssignment = true` ✅
- User **CHỈ XEM** phase và assignment, không được sửa
- Phase hiển thị text read-only: "Planning (Working)"
- Assignment hiển thị text read-only: "Nguyễn Văn A (nguyenvana@example.com)"
- Background màu xám (`bg-gray-50`) để rõ là read-only
- **Có thể edit**: Status, Priority, Description, Dates, Progress

**SubTask:**
- `readOnlyAssignment = true` ✅
- User **CHỈ XEM** assignment, không được sửa
- Assignment hiển thị text read-only: "Nguyễn Văn A (nguyenvana@example.com)"
- Background màu xám (`bg-gray-50`) để rõ là read-only
- **Có thể edit**: Status, Priority, Description, Dates, Progress

### 🟢 Leader View (`currentView === 'leader'`)
**Task:**
- `readOnlyPhaseAndAssignment = true` ✅
- Leader **CHỈ XEM** phase và assignment, không được sửa
- Phase hiển thị text read-only: "Planning (Working)"
- Assignment hiển thị text read-only: "Nguyễn Văn A (nguyenvana@example.com)"
- Background màu xám (`bg-gray-50`) để rõ là read-only
- **Có thể edit**: Status, Priority, Description, Dates, Progress

**SubTask:**
- `readOnlyAssignment = true` ✅
- Leader **CHỈ XEM** assignment, không được sửa
- Assignment hiển thị text read-only: "Nguyễn Văn A (nguyenvana@example.com)"
- Background màu xám (`bg-gray-50`) để rõ là read-only
- **Có thể edit**: Status, Priority, Description, Dates, Progress

### 🔴 Admin View (`currentView === 'admin'`)
**Task:**
- `readOnlyPhaseAndAssignment = true` ✅
- Admin **CHỈ XEM** phase và assignment, không được sửa
- Phase hiển thị text read-only: "Planning (Working)"
- Assignment hiển thị text read-only: "Nguyễn Văn A (nguyenvana@example.com)"
- Background màu xám (`bg-gray-50`) để rõ là read-only
- **Có thể edit**: Status, Priority, Description, Dates, Progress

**SubTask:**
- `readOnlyAssignment = true` ✅
- Admin **CHỈ XEM** assignment, không được sửa
- Assignment hiển thị text read-only: "Nguyễn Văn A (nguyenvana@example.com)"
- Background màu xám (`bg-gray-50`) để rõ là read-only
- **Có thể edit**: Status, Priority, Description, Dates, Progress

## UI Examples

### Task - Editable (User/Leader View)
```
┌─────────────────────────────────────┐
│ Project Phase *                     │
│ ┌─────────────────────────────────┐ │
│ │ Planning (Working) ▼            │ │ ← Dropdown, có thể chọn
│ │ - Design (Open)                 │ │
│ │ - Development (Working)         │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│ Assign To                           │
│ ┌─────────────────────────────────┐ │
│ │ Select user... ▼                │ │ ← Dropdown, có thể chọn
│ │ - Nguyễn Văn A (email@...)      │ │
│ │ - Trần Thị B (email@...)        │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### Task - Read-Only (Admin View)
```
┌─────────────────────────────────────┐
│ Project Phase *                     │
│ ┌─────────────────────────────────┐ │
│ │ Planning (Working)              │ │ ← Text, màu xám, không edit được
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│ Assign To                           │
│ ┌─────────────────────────────────┐ │
│ │ Nguyễn Văn A (email@example.com)│ │ ← Text, màu xám, không edit được
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### SubTask - Editable (User/Leader View)
```
┌─────────────────────────────────────┐
│ Assign To                           │
│ ┌─────────────────────────────────┐ │
│ │ Select user... ▼                │ │ ← Dropdown, có thể chọn
│ │ - Nguyễn Văn A (email@...)      │ │
│ │ - Trần Thị B (email@...)        │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### SubTask - Read-Only (Admin View)
```
┌─────────────────────────────────────┐
│ Assign To                           │
│ ┌─────────────────────────────────┐ │
│ │ Nguyễn Văn A (email@example.com)│ │ ← Text, màu xám, không edit được
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

## Data Flow

### Admin Edit SubTask (Read-Only Assignment):

```
AdminTasksView: Click SubTask
    ↓
TasksPage: handleTaskClick()
    ↓
setSelectedSubTaskForEdit(task)
setEditSubTaskModalOpen(true)
    ↓
EditSubTask renders with readOnlyAssignment={true}
    ↓
Fetch assignedUserData from User doctype
    ↓
Display: "Full Name (Email)" in gray box
    ↓
On Save: Skip assignment logic
    ↓
Only update: subject, status, priority, dates, description
```

### User/Leader Edit SubTask (Editable Assignment):

```
UserTasksView / LeaderTasksView: Click SubTask
    ↓
TasksPage: handleTaskClick()
    ↓
setSelectedSubTaskForEdit(task)
setEditSubTaskModalOpen(true)
    ↓
EditSubTask renders with readOnlyAssignment={false}
    ↓
Fetch projectUsers for dropdown
    ↓
Display: Dropdown with project users
    ↓
On Save: Handle assignment changes
    ↓
Update: All fields + assignment (assignSubTask/unassignSubTask)
```

## Benefits

### ✅ Security
- Admin không vô tình thay đổi assignment khi xem tasks
- Clear separation of concerns giữa viewing và assigning

### ✅ UX Clarity
- Gray background (`bg-gray-50`) cho biết field là read-only
- Hiển thị full name + email thay vì dropdown → dễ đọc hơn
- Không có confusion về việc có thể edit hay không

### ✅ Consistency
- AdminTasksView: View-only mode cho assignments
- UserTasksView/LeaderTasksView: Full edit mode
- Behavior khác nhau rõ ràng theo role

### ✅ Data Integrity
- Assignment changes chỉ xảy ra khi có quyền
- Tránh conflicts khi nhiều admins xem cùng lúc
- Assignment logic được skip hoàn toàn khi readOnly

## Testing Checklist

### ✅ Admin View - Task Tests:

1. **Open Task from AdminTasksView**
   - [ ] Trường "Project Phase" hiển thị tên phase hiện tại
   - [ ] Trường "Assign To" hiển thị tên người được assign
   - [ ] Cả 2 trường đều có background màu xám (`bg-gray-50`)
   - [ ] Không có dropdown, chỉ text
   - [ ] Phase format: "Phase Name (Status)"
   - [ ] Assignment format: "Full Name (Email)"

2. **Edit Task trong Admin View**
   - [ ] Có thể edit: Subject, Status, Priority, Dates, Description
   - [ ] Không thể edit: Phase, Assignment
   - [ ] Click Save → Phase và Assignment không thay đổi
   - [ ] Toast: "Task updated successfully"

3. **Task không có phase/assignment**
   - [ ] Phase hiển thị: "Chưa có Phase"
   - [ ] Assignment hiển thị: "Chưa có người được giao"
   - [ ] Vẫn màu xám, read-only

### ✅ Admin View - SubTask Tests:

1. **Open SubTask from AdminTasksView**
   - [ ] Trường "Assign To" hiển thị tên người được assign
   - [ ] Background màu xám (`bg-gray-50`)
   - [ ] Không có dropdown, chỉ text
   - [ ] Hiển thị format: "Full Name (Email)"

2. **Edit SubTask trong Admin View**
   - [ ] Có thể edit: Subject, Status, Priority, Dates, Description
   - [ ] Không thể edit: Assignment
   - [ ] Click Save → Assignment không thay đổi
   - [ ] Toast: "SubTask updated successfully"

3. **SubTask không có assignment**
   - [ ] Hiển thị: "Chưa có người được giao"
   - [ ] Vẫn màu xám, read-only

### ✅ User/Leader View Tests:

1. **Open Task from UserTasksView/LeaderTasksView**
   - [ ] Trường "Project Phase" là dropdown
   - [ ] Trường "Assign To" là dropdown
   - [ ] Có thể chọn phases và users từ danh sách
   - [ ] Background trắng, có thể edit

2. **Open SubTask from UserTasksView/LeaderTasksView**
   - [ ] Trường "Assign To" là dropdown
   - [ ] Có thể chọn users từ danh sách
   - [ ] Background trắng, có thể edit

3. **Change Phase and Assignment**
   - [ ] Chọn phase khác → Save successful
   - [ ] Chọn user khác → Save successful
   - [ ] Phase và Assignment được cập nhật trong database

## Related Files

- `src/pages/projects-page/components/task/EditTask.tsx` - Added readOnlyPhaseAndAssignment prop
- `src/pages/projects-page/components/subtask/EditSubTask.tsx` - Added readOnlyAssignment prop
- `src/pages/tasks-page/TasksPage.tsx` - Always pass readOnly props as `true`
- `src/pages/tasks-page/components/UserTasksView.tsx` - User view component
- `src/pages/tasks-page/components/LeaderTasksView.tsx` - Leader view component
- `src/pages/tasks-page/components/AdminTasksView.tsx` - Admin view component

**Note:** Để edit Phase và Assignment, sử dụng EditTask/EditSubTask từ **Project Page** (không pass readOnly props)

## Notes

- `readOnlyPhaseAndAssignment` (Task) và `readOnlyAssignment` (SubTask) default là `false` để backward compatible
- **TasksPage** luôn pass `readOnly = true` cho TẤT CẢ views (User, Leader, Admin)
- **Project Page** không pass readOnly props → Phase và Assignment có thể edit
- User info được fetch từ User doctype với fields: `name`, `full_name`, `email`
- Phase info được lấy từ `projectPhases` array với fields: `name`, `subject`, `status`
- Nếu không có assigned user: Hiển thị "Chưa có người được giao"
- Nếu không có phase: Hiển thị "Chưa có Phase"
- Assignment logic hoàn toàn bị skip khi readOnly (không gọi assignTask/unassignTask)
- Phase change logic hoàn toàn bị skip khi readOnly (không update phase document)

### Workflow:
1. **Project Manager** vào **Project Page** → Plan phases → Assign tasks → Set assignments
2. **Team members** vào **Tasks Page** → Xem tasks được giao → Update status, progress, notes
3. **Muốn đổi phase/assignment** → Quay lại **Project Page** để edit
