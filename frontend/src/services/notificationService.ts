import { useFrappeGetCall, useFrappeUpdateDoc } from 'frappe-react-sdk';

export interface Notification {
  name: string;
  subject: string;
  email_content?: string;
  document_type?: string;
  document_name?: string;
  from_user?: string;
  creation: string;
  read?: 0 | 1;
  type?: string;
}

/**
 * Hook to fetch notifications for the current user using backend API
 */
export const useNotifications = () => {
  const { data, error, isLoading, mutate } = useFrappeGetCall<{ message: Notification[] }>(
    'todo.api.get_user_notifications',
    undefined,
    undefined,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false
    }
  );
  
  console.log('Notifications API raw result:', { data, error, isLoading });
  
  // useFrappeGetCall returns data in { message: [...] } format
  const notifications = data?.message || [];
  
  return {
    data: notifications,
    error,
    isLoading,
    mutate
  };
};

/**
 * Hook to mark notification as read
 */
export const useMarkNotificationRead = () => {
  const { updateDoc } = useFrappeUpdateDoc();
  
  const markAsRead = async (notificationName: string) => {
    try {
      await updateDoc('Notification Log', notificationName, {
        read: 1
      });
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  return { markAsRead };
};

/**
 * Hook to get unread notification count
 */
export const useUnreadNotificationCount = () => {
  const { data: notifications } = useNotifications();
  
  const unreadCount = notifications?.filter(n => n.read === 0).length || 0;
  
  return { unreadCount };
};
