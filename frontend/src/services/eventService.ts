import { useFrappeGetDocList, useFrappeGetDoc, useFrappeCreateDoc, useFrappeUpdateDoc, useFrappeDeleteDoc, useFrappeGetCall } from 'frappe-react-sdk';
import type { Event } from '@/types/Desk/Event';

// Custom hooks for Event management

/**
 * Hook to fetch events for current user based on their role
 * - Admin and Projects Manager: See all events
 * - Regular users: Only events where they are participants or owner
 */
export const useEvents = () => {
  const { data, error, isLoading, mutate } = useFrappeGetCall<{ message: Event[] }>(
    'todo.api.get_user_events',
    undefined,
    undefined,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false
    }
  );
  
  console.log('User Events API result:', { data, error, isLoading });
  
  // useFrappeGetCall returns data in { message: [...] } format
  const events = data?.message || [];
  
  return {
    data: events,
    error,
    isLoading,
    mutate
  };
};

/**
 * Legacy hook for backward compatibility - fetches all events without filtering
 * Use useEvents() instead for role-based filtering
 */
export const useEventsAll = (filters?: any[], orderBy?: { field: string; order: 'asc' | 'desc' }) => {
  return useFrappeGetDocList<Event>('Event', {
    fields: [
      'name',
      'subject',
      'event_category',
      'event_type',
      'color',
      'starts_on',
      'ends_on',
      'status',
      'all_day',
      'description',
      'event_participants',
      'google_meet_link',
      'add_video_conferencing',
      'reference_doctype',
      'reference_docname',
      'repeat_this_event',
      'repeat_on',
      'repeat_till',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
      'sunday',
      'creation',
      'modified'
    ],
    filters: filters || [],
    orderBy: orderBy || {
      field: 'starts_on',
      order: 'desc'
    }
  });
};

export const useEvent = (name: string | null) => {
  return useFrappeGetDoc<Event>('Event', name || undefined);
};

export const useCreateEvent = () => {
  return useFrappeCreateDoc<Event>();
};

export const useUpdateEvent = () => {
  return useFrappeUpdateDoc<Event>();
};

export const useDeleteEvent = () => {
  return useFrappeDeleteDoc();
};

// Event business logic helpers
export class EventService {
  
  // Create a new event
  static async createEvent(createDoc: ReturnType<typeof useFrappeCreateDoc<Event>>, data: Partial<Event>): Promise<Event> {
    const eventData = {
      subject: data.subject || '',
      event_category: data.event_category || 'Meeting',
      event_type: data.event_type || 'Public',
      starts_on: data.starts_on || new Date().toISOString(),
      status: data.status || 'Open',
      description: data.description,
      event_participants: data.event_participants || [],
      all_day: data.all_day || 0,
      ends_on: data.ends_on,
      color: data.color,
      add_video_conferencing: data.add_video_conferencing || 0,
      google_meet_link: data.google_meet_link,
      ...data
    } as Event;

    const result = await createDoc.createDoc('Event', eventData);
    return result;
  }

  // Update existing event
  static async updateEvent(updateDoc: ReturnType<typeof useFrappeUpdateDoc<Event>>, name: string, data: Partial<Event>): Promise<Event> {
    const result = await updateDoc.updateDoc('Event', name, data);
    return result;
  }

  // Delete event
  static async deleteEvent(deleteDoc: ReturnType<typeof useFrappeDeleteDoc>, name: string): Promise<void> {
    await deleteDoc.deleteDoc('Event', name);
  }

  // Helper to format event date/time
  static formatEventDateTime(dateString: string): { date: string; time: string } {
    const date = new Date(dateString);
    return {
      date: date.toISOString().split('T')[0],
      time: date.toTimeString().slice(0, 5)
    };
  }

  // Helper to calculate event duration in minutes
  static calculateDuration(starts_on: string, ends_on?: string): number {
    if (!ends_on) return 60; // default 60 minutes
    const start = new Date(starts_on);
    const end = new Date(ends_on);
    return Math.round((end.getTime() - start.getTime()) / (1000 * 60));
  }

  // Helper to get participants emails
  static getParticipantsEmails(event: Event): string[] {
    return event.event_participants?.map(p => p.email).filter(Boolean) as string[] || [];
  }
}
