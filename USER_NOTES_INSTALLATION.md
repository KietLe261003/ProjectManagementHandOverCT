# User Notes System - Installation Guide

## 📋 Overview
This guide explains how to install and configure the User Notes system in your Frappe/ERPNext application.

## 🚀 Installation Steps

### 1. Install the DocType

The User Note doctype has been created in the `todo/todo/doctype/user_note/` directory. To install it:

```bash
# Navigate to your Frappe bench
cd /path/to/your/frappe-bench

# Install the custom app (if not already installed)
bench --site your-site.local install-app todo

# Migrate the database to create the new doctype
bench --site your-site.local migrate

# Clear cache
bench --site your-site.local clear-cache
```

### 2. Alternative Installation via UI

If you prefer to install via the Frappe UI:

1. Go to `Desk > Developer > DocType`
2. Create a new DocType called "User Note"
3. Copy the field configuration from `user_note.json`
4. Save and enable the DocType

### 3. Enable Real API Calls

Once the DocType is installed, update the service file to use real API calls:

In `frontend/src/services/userNoteService.ts`, replace the mock implementations with the actual Frappe SDK calls:

```typescript
// Replace the mock useUserNotes function with:
static useUserNotes() {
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

  return { notes: notes || [], isLoading, error, mutate };
}
```

### 4. Update Imports

Don't forget to restore the full imports in the service file:

```typescript
import { 
  useFrappeGetDocList, 
  useFrappeGetDoc, 
  useFrappeCreateDoc, 
  useFrappeUpdateDoc, 
  useFrappeDeleteDoc, 
  useFrappeAuth 
} from 'frappe-react-sdk';
```

## 🔧 Configuration

### Permissions
The User Note doctype is configured with these permissions:
- **System Manager**: Full access
- **All Users**: Can create, read, update, delete their own notes (if_owner = 1)

### Fields
- `title`: Note title (required)
- `content`: Note content with rich text support
- `note_type`: General, Meeting, Task, Idea, Reminder
- `priority`: Low, Medium, High, Urgent
- `tags`: Comma-separated tags
- `is_private`: Private notes (default: checked)
- `user`: Auto-assigned to current user
- `date_created`: Auto-filled timestamp

## 🧪 Testing

### Current State (Mock Data)
The system currently uses mock data for testing the UI. You should see:
- 3 sample notes with different types and priorities
- Full functionality for viewing, filtering, and searching
- Mock create/edit/delete operations (console logs only)

### After Installation
Once the DocType is installed and real API calls are enabled:
- Notes will be saved to the database
- Users will only see their own notes
- All CRUD operations will work with real data
- Notes will persist across sessions

## 🎯 Features Available

- ✅ **UI Components**: Fully functional interface
- ✅ **Filtering**: By type, priority, and search terms
- ✅ **Mock Operations**: Create, edit, delete (console logs)
- ⏳ **Real API**: Pending DocType installation
- ⏳ **Data Persistence**: Pending DocType installation

## 🔍 Troubleshooting

### Common Issues

1. **"There was an error while fetching the documents"**
   - This means the User Note DocType doesn't exist yet
   - Follow the installation steps above

2. **Permission Denied**
   - Check that the user has proper roles
   - Verify DocType permissions are set correctly

3. **Fields Not Found**
   - Ensure all fields from `user_note.json` are created
   - Run `bench migrate` to update the database schema

### Logs
Check the browser console and Frappe logs:
```bash
# Check Frappe logs
tail -f sites/your-site.local/logs/web.log

# Check database
bench --site your-site.local console
>>> frappe.db.sql("SHOW TABLES LIKE 'tabUser Note'")
```

## 📱 Usage

Once installed, users can:
1. Click the "Ghi chú" button in the sidebar
2. Create new notes with rich text content
3. Organize notes by type and priority
4. Add tags for better organization
5. Search through their note collection
6. Edit and delete existing notes

The system is designed to be intuitive and user-friendly with a clean, modern interface.