export interface UserNote {
  name?: string;
  title: string;
  content: string;
  note_type: 'General' | 'Meeting' | 'Task' | 'Idea' | 'Reminder';
  user: string;
  date_created: string;
  tags?: string;
  is_private: number; // 0 or 1 (checkbox)
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  creation?: string;
  modified?: string;
  modified_by?: string;
  owner?: string;
}