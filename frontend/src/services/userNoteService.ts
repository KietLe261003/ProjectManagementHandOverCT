import {
  useFrappeAuth,
  useFrappeGetDocList,
  useFrappeCreateDoc,
  useFrappeUpdateDoc,
  useFrappeDeleteDoc
} from 'frappe-react-sdk';
import { useMemo } from 'react';
import type { UserNote } from '@/types/UserNote';

// Get all notes for current user (from Frappe doctype)
export const useUserNotes = () => {
  const { currentUser } = useFrappeAuth();
  const {
    data: notes,
    isLoading,
    error,
    mutate
  } = useFrappeGetDocList<UserNote>(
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

// Get notes with filters
export const useFilteredUserNotes = (noteType?: string, searchTerm?: string, priority?: string) => {
  const { currentUser } = useFrappeAuth();
  // Build filters array
  const filters: any[] = [['user', '=', currentUser || '']];
  if (noteType && noteType !== 'All') filters.push(['note_type', '=', noteType]);
  if (priority && priority !== 'All') filters.push(['priority', '=', priority]);
  // useFrappeGetDocList supports search via filter, but for fulltext search, filter client-side
  const {
    data: notes,
    isLoading,
    error,
    mutate
  } = useFrappeGetDocList<UserNote>(
    'User Note',
    {
      fields: [
        'name', 'title', 'content', 'note_type', 'user',
        'date_created', 'tags', 'is_private', 'priority',
        'creation', 'modified'
      ],
      filters,
      orderBy: { field: 'date_created', order: 'desc' },
      limit: 0
    },
    currentUser ? 'user-notes-filtered' : null
  );
  // Client-side search
  const filteredNotes = useMemo(() => {
    if (!notes) return [];
    if (!searchTerm) return notes;
    const searchLower = searchTerm.toLowerCase();
    return notes.filter(note =>
      note.title.toLowerCase().includes(searchLower) ||
      note.content.toLowerCase().includes(searchLower) ||
      (note.tags?.toLowerCase().includes(searchLower))
    );
  }, [notes, searchTerm]);
  return {
    notes: filteredNotes,
    isLoading,
    error,
    mutate
  };
};

// Get single note by ID (mock implementation)
export const useUserNote = (noteId: string | null) => {
  const { notes } = useUserNotes();
  const note = useMemo(() => {
    return notes.find(n => n.name === noteId) || null;
  }, [notes, noteId]);

  return {
    note,
    isLoading: false,
    error: null,
    mutate: () => Promise.resolve()
  };
};

// Create new note (real API)
export const useCreateUserNote = () => {
  const { createDoc, loading, error } = useFrappeCreateDoc<UserNote>();
  return {
    createNote: (doc: Omit<UserNote, 'name' | 'creation' | 'modified'>) => createDoc('User Note', doc),
    isCreating: loading,
    error
  };
};

// Update note (real API)
export const useUpdateUserNote = () => {
  const { updateDoc, loading, error } = useFrappeUpdateDoc<UserNote>();
  return {
    updateNote: (name: string, doc: Partial<UserNote>) => updateDoc('User Note', name, doc),
    isUpdating: loading,
    error
  };
};

// Delete note (real API)
export const useDeleteUserNote = () => {
  const { deleteDoc, loading, error } = useFrappeDeleteDoc();
  return {
    deleteNote: (name: string) => deleteDoc('User Note', name),
    isDeleting: loading,
    error
  };
};

// Get notes by type for quick access
export const useMeetingNotes = () => {
  return useFilteredUserNotes('Meeting');
};

export const useTaskNotes = () => {
  return useFilteredUserNotes('Task');
};

export const useGeneralNotes = () => {
  return useFilteredUserNotes('General');
};

// Utility functions
export const formatNoteDate = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - date.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    return 'Today';
  } else if (diffDays === 2) {
    return 'Yesterday';
  } else if (diffDays <= 7) {
    return `${diffDays - 1} days ago`;
  } else {
    return date.toLocaleDateString();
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