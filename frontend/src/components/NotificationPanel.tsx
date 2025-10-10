import React, { useState } from 'react';
import { Bell, Calendar, Check, ExternalLink, X } from 'lucide-react';
import { useNotifications, useMarkNotificationRead } from '@/services/notificationService';
import { useEvents } from '@/services/eventService';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';

interface NotificationPanelProps {
  onClose?: () => void;
}

type TabType = 'notifications' | 'events';

export const NotificationPanel: React.FC<NotificationPanelProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<TabType>('notifications');
  const { data: notifications, isLoading: notificationsLoading, mutate: refreshNotifications } = useNotifications();
  const { data: events, isLoading: eventsLoading } = useEvents();
  const { markAsRead } = useMarkNotificationRead();
  const navigate = useNavigate();

  const unreadNotifications = notifications?.filter(n => n.read === 0) || [];
  
  // Count today's events with status "Open"
  const todayEvents = events?.filter(e => {
    const eventDate = new Date(e.starts_on);
    const today = new Date();
    return eventDate.toDateString() === today.toDateString() && e.status === 'Open';
  }) || [];

  // Get latest events where user is participant (for notification panel)
  // Sort: Open events first (by start time - nearest first), then other events
  const latestParticipantEvents = events?.filter(e => {
    // Only show upcoming or recent events (within last 7 days or future)
    const eventDate = new Date(e.starts_on);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    
    return eventDate >= sevenDaysAgo;
  })
  .sort((a, b) => {
    // Priority 1: Open events first, sorted by start time (nearest first)
    if (a.status === 'Open' && b.status === 'Open') {
      return new Date(a.starts_on).getTime() - new Date(b.starts_on).getTime();
    }
    // Only a is Open: a comes first
    if (a.status === 'Open') return -1;
    // Only b is Open: b comes first
    if (b.status === 'Open') return 1;
    // Priority 2: Both not Open - sort by creation date (newest first)
    return new Date(b.creation).getTime() - new Date(a.creation).getTime();
  })
  .slice(0, 10) || []; // Show only latest 10

  const handleMarkAsRead = async (notificationName: string) => {
    await markAsRead(notificationName);
    refreshNotifications();
  };

  const getTimeAgo = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true, locale: vi });
    } catch {
      return dateString;
    }
  };

  const getNotificationIcon = (type?: string) => {
    switch (type) {
      case 'Alert':
        return '⚠️';
      case 'Mention':
        return '@';
      case 'Assignment':
        return '📋';
      case 'Share':
        return '🔗';
      default:
        return '📢';
    }
  };

  return (
    <div className="w-96 bg-white rounded-lg shadow-xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="border-b border-gray-200">
        <div className="flex items-center justify-between p-4">
          <h3 className="text-lg font-semibold text-gray-900">Notifications</h3>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('notifications')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors relative ${
              activeTab === 'notifications'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              Notifications
              {unreadNotifications.length > 0 && (
                <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold text-white bg-red-500 rounded-full">
                  {unreadNotifications.length}
                </span>
              )}
            </div>
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors relative ${
              activeTab === 'events'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              Events
              {todayEvents.length > 0 && (
                <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold text-white bg-blue-500 rounded-full">
                  {todayEvents.length}
                </span>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-h-[500px] overflow-y-auto">
        {activeTab === 'notifications' ? (
          <div>
            {notificationsLoading ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-sm text-gray-500 mt-2">Loading...</p>
              </div>
            ) : notifications && notifications.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {notifications.map((notification) => (
                  <div
                    key={notification.name}
                    className={`p-4 hover:bg-gray-50 transition-colors cursor-pointer ${
                      notification.read === 0 ? 'bg-blue-50' : ''
                    }`}
                    onClick={() => {
                      if (notification.read === 0) {
                        handleMarkAsRead(notification.name);
                      }
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-lg">
                          {notification.from_user ? (
                            notification.from_user.substring(0, 2).toUpperCase()
                          ) : (
                            getNotificationIcon(notification.type)
                          )}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-sm ${notification.read === 0 ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                            {notification.subject}
                          </p>
                          {notification.read === 0 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMarkAsRead(notification.name);
                              }}
                              className="flex-shrink-0 p-1 rounded hover:bg-gray-200 transition-colors"
                              title="Mark as read"
                            >
                              <Check className="h-3 w-3 text-gray-500" />
                            </button>
                          )}
                        </div>
                        {notification.email_content && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                            {notification.email_content.replace(/<[^>]*>/g, '')}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-xs text-gray-400">
                            {getTimeAgo(notification.creation)}
                          </span>
                          {notification.document_type && notification.document_name && (
                            <>
                              <span className="text-xs text-gray-300">•</span>
                              <a
                                href={`/app/${notification.document_type.toLowerCase().replace(/\s+/g, '-')}/${notification.document_name}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {notification.document_type}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Bell className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No notifications</p>
              </div>
            )}
          </div>
        ) : (
          <div>
            {eventsLoading ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-sm text-gray-500 mt-2">Loading events...</p>
              </div>
            ) : latestParticipantEvents && latestParticipantEvents.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {latestParticipantEvents.map((event) => {
                  const eventDate = new Date(event.starts_on);
                  const isToday = eventDate.toDateString() === new Date().toDateString();
                  
                  return (
                    <div
                      key={event.name}
                      className="p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => navigate(`/todo/meetings/${event.name}`)}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            isToday ? 'bg-blue-100' : 'bg-gray-100'
                          }`}>
                            <Calendar className={`h-4 w-4 ${isToday ? 'text-blue-600' : 'text-gray-600'}`} />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-sm font-medium ${isToday ? 'text-blue-900' : 'text-gray-900'}`}>
                              {event.subject}
                            </p>
                            {isToday && (
                              <span className="flex-shrink-0 inline-flex items-center px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                                Today
                              </span>
                            )}
                          </div>
                          {event.description && (
                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                              {event.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-2 text-xs text-gray-500 flex-wrap">
                            <span>
                              {eventDate.toLocaleDateString('vi-VN', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                            {event.event_category && (
                              <>
                                <span className="text-gray-300">•</span>
                                <span className="inline-flex items-center px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">
                                  {event.event_category}
                                </span>
                              </>
                            )}
                            {event.status && (
                              <>
                                <span className="text-gray-300">•</span>
                                <span className={`inline-flex items-center px-2 py-0.5 text-xs rounded font-medium ${
                                  event.status === 'Open' 
                                    ? 'bg-green-100 text-green-700' 
                                    : event.status === 'Completed'
                                    ? 'bg-gray-100 text-gray-700'
                                    : event.status === 'Cancelled'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-blue-100 text-blue-700'
                                }`}>
                                  {event.status}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Calendar className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No recent events</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      {activeTab === 'notifications' && notifications && notifications.length > 0 && (
        <div className="border-t border-gray-200 p-3">
          <button className="w-full text-sm text-blue-600 hover:text-blue-700 font-medium">
            View all notifications
          </button>
        </div>
      )}
      {activeTab === 'events' && latestParticipantEvents && latestParticipantEvents.length > 0 && (
        <div className="border-t border-gray-200 p-3">
          <button 
            onClick={() => navigate('/todo/meetings')}
            className="w-full text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            View all events
          </button>
        </div>
      )}
    </div>
  );
};
