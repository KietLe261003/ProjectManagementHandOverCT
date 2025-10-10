import React, { useMemo, useState, useCallback } from 'react';
import { Calendar, dateFnsLocalizer, Views } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { vi } from 'date-fns/locale';
import type { Event } from '@/types/Desk/Event';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import './EventsCalendar.css';

// Setup localizer with Vietnamese locale
const locales = {
  'vi': vi,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

interface EventsCalendarProps {
  events: Event[];
  onSelectEvent?: (event: Event) => void;
}

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: Event;
  allDay?: boolean;
}

export const EventsCalendar: React.FC<EventsCalendarProps> = ({ events, onSelectEvent }) => {
  const [currentView, setCurrentView] = useState<typeof Views[keyof typeof Views]>(Views.MONTH);
  const [currentDate, setCurrentDate] = useState(new Date());

  // Transform Event[] to CalendarEvent[]
  const calendarEvents: CalendarEvent[] = useMemo(() => {
    if (!events) return [];
    
    return events.map(event => {
      const start = new Date(event.starts_on);
      const end = event.ends_on ? new Date(event.ends_on) : new Date(start.getTime() + 60 * 60 * 1000); // Default 1 hour if no end time
      
      return {
        id: event.name,
        title: `${event.subject} (${start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })})`,
        start,
        end,
        resource: event,
        allDay: event.all_day === 1,
      };
    });
  }, [events]);

  // Event style getter - color based on event category and status
  const eventStyleGetter = (event: CalendarEvent) => {
    const eventData = event.resource;
    let backgroundColor = '#3b82f6'; // Default blue
    
    // Priority 1: Status-based colors (override category colors)
    if (eventData.status === 'Cancelled') {
      backgroundColor = '#ef4444'; // Red for cancelled
    } else if (eventData.status === 'Completed') {
      backgroundColor = '#d1d5db'; // Light gray for completed
    } else {
      // Priority 2: Category-based colors (for Open events)
      switch (eventData.event_category) {
        case 'Meeting':
          backgroundColor = '#3b82f6'; // Blue
          break;
        case 'Event':
          backgroundColor = '#10b981'; // Green
          break;
        case 'Call':
          backgroundColor = '#8b5cf6'; // Purple
          break;
        default:
          backgroundColor = '#6b7280'; // Gray
      }
    }

    return {
      style: {
        backgroundColor,
        borderRadius: '4px',
        opacity: 0.9,
        color: 'white',
        border: '0px',
        display: 'block',
        fontSize: '0.875rem',
        padding: '2px 5px',
      }
    };
  };

  const handleSelectEvent = (event: CalendarEvent) => {
    if (onSelectEvent) {
      onSelectEvent(event.resource);
    }
  };

  // Custom event component for better time display
  const CustomEvent = ({ event }: { event: CalendarEvent }) => {
    const startTime = event.start.toLocaleTimeString('vi-VN', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    // Compact display for month view
    return (
      <div style={{ 
        fontSize: '0.65rem', 
        lineHeight: '1.1',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }}>
        <strong style={{ marginRight: '4px' }}>
          {startTime}
        </strong>
        <span>
          {event.resource.subject}
        </span>
      </div>
    );
  };

  // Handle view change
  const handleViewChange = useCallback((view: typeof Views[keyof typeof Views]) => {
    setCurrentView(view);
  }, []);

  // Handle navigate (when clicking on dates)
  const handleNavigate = useCallback((date: Date) => {
    setCurrentDate(date);
  }, []);

  // Handle drill down (when clicking on a date in month view)
  const handleDrillDown = useCallback((date: Date, view: typeof Views[keyof typeof Views]) => {
    setCurrentDate(date);
    setCurrentView(view);
  }, []);

  // Custom messages in Vietnamese
  const messages = {
    allDay: 'Cả ngày',
    previous: 'Trước',
    next: 'Sau',
    today: 'Hôm nay',
    month: 'Tháng',
    week: 'Tuần',
    day: 'Ngày',
    agenda: 'Lịch trình',
    date: 'Ngày',
    time: 'Thời gian',
    event: 'Sự kiện',
    noEventsInRange: 'Không có sự kiện nào trong khoảng thời gian này.',
    showMore: (total: number) => `+ ${total} cuộc họp khác`,
  };

  return (
    <div className="events-calendar-container">
      <Calendar
        localizer={localizer}
        events={calendarEvents}
        startAccessor="start"
        endAccessor="end"
        style={{ height: '600px' }}
        onSelectEvent={handleSelectEvent}
        eventPropGetter={eventStyleGetter}
        components={{
          event: CustomEvent as any,
        }}
        messages={messages}
        culture="vi"
        view={currentView}
        onView={handleViewChange}
        date={currentDate}
        onNavigate={handleNavigate}
        onDrillDown={handleDrillDown}
        views={[Views.MONTH, Views.WEEK, Views.DAY, Views.AGENDA]}
        popup
        selectable
        tooltipAccessor={(event: CalendarEvent) => {
          const e = event.resource;
          const startTime = event.start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
          const endTime = event.end.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
          return `${startTime} - ${endTime} | ${e.subject}\n${e.event_category || ''}\n${e.status || ''}`;
        }}
      />
      
      {/* Legend */}
      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
        <p className="text-sm font-medium text-gray-700 mb-2">Chú thích:</p>
        <div className="flex items-center gap-6 text-sm flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: '#3b82f6' }}></div>
            <span className="text-gray-600">Meeting</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: '#10b981' }}></div>
            <span className="text-gray-600">Event</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: '#8b5cf6' }}></div>
            <span className="text-gray-600">Call</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: '#ef4444' }}></div>
            <span className="text-gray-600">Đã hủy</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: '#d1d5db' }}></div>
            <span className="text-gray-600">Hoàn thành</span>
          </div>
        </div>
      </div>
    </div>
  );
};
