import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, MapPin, Plus, Video, FileText, CheckCircle, Search } from 'lucide-react';
import type { Event } from '@/types/Desk/Event';
import { useEvents, useDeleteEvent, EventService } from '@/services/eventService';
import { CreateEventModal } from './CreateEventModal';
import { EditEventModal } from './EditEventModal';
import { EventsCalendar } from '@/components/EventsCalendar';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useFrappeGetDocList } from 'frappe-react-sdk';

const meetingTypes = [
  { value: 'all', label: 'Tất cả cuộc họp' },
  { value: 'Meeting', label: 'Meeting' },
  { value: 'Event', label: 'Event' },
  { value: 'Call', label: 'Call' },
  { value: 'Other', label: 'Other' }
];

// Helper function to strip HTML and truncate text
const stripHtmlAndTruncate = (html: string, maxLength: number = 100): string => {
  if (!html) return '';
  
  // Remove HTML tags
  const text = html.replace(/<[^>]*>/g, '');
  
  // Decode HTML entities
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  const decoded = textarea.value;
  
  // Truncate and add ellipsis if needed
  if (decoded.length <= maxLength) {
    return decoded;
  }
  
  return decoded.substring(0, maxLength).trim() + '...';
};

export const MeetingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedType, setSelectedType] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedTeam, setSelectedTeam] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  // Fetch events from API
  const { data: events, isLoading, error, mutate } = useEvents();
  const { deleteDoc } = useDeleteEvent();
  
  // Fetch teams for filter
  const { data: teams } = useFrappeGetDocList('Team', {
    fields: ['name'],
    limit: 1000
  });
  
  // Check user roles for permissions
  const { roles, hasProjectsManager, isAdministrator } = useUserRoles();
  
  // Check if user can manage events (create, edit, delete)
  const canManageEvents = useMemo(() => {
    return isAdministrator || 
           hasProjectsManager || 
           roles.includes('Project Manager') || 
           roles.includes('Projects Manager');
  }, [isAdministrator, hasProjectsManager, roles]);

  // Filter and search events
  const filteredEvents = useMemo(() => {
    if (!events) return [];
    
    let filtered = events.filter(event => {
      const matchesType = selectedType === 'all' || event.event_category === selectedType;
      const matchesStatus = selectedStatus === 'all' || event.status === selectedStatus;
      const matchesTeam = selectedTeam === 'all' || event.reference_docname === selectedTeam;
      const matchesSearch = searchTerm === '' || 
        event.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
        event.description?.toLowerCase().includes(searchTerm.toLowerCase());
      
      return matchesType && matchesStatus && matchesTeam && matchesSearch;
    });
    
    // Sort: Open events first (by start time), then other events
    filtered.sort((a, b) => {
      // Both Open: sort by start time (nearest first)
      if (a.status === 'Open' && b.status === 'Open') {
        return new Date(a.starts_on).getTime() - new Date(b.starts_on).getTime();
      }
      // Only a is Open: a comes first
      if (a.status === 'Open') return -1;
      // Only b is Open: b comes first
      if (b.status === 'Open') return 1;
      // Both not Open: sort by start time (newest first)
      return new Date(b.starts_on).getTime() - new Date(a.starts_on).getTime();
    });
    
    return filtered;
  }, [events, selectedType, selectedStatus, selectedTeam, searchTerm]);

  // Pagination
  const totalPages = Math.ceil(filteredEvents.length / itemsPerPage);
  const paginatedEvents = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredEvents.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredEvents, currentPage, itemsPerPage]);

  // Reset pagination when search or filter changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedType, selectedStatus, selectedTeam]);

  const getTypeColor = (type?: string) => {
    switch (type) {
      case 'Meeting': return 'bg-blue-100 text-blue-800';
      case 'Event': return 'bg-green-100 text-green-800';
      case 'Call': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'Open': return 'bg-blue-100 text-blue-800';
      case 'Completed': return 'bg-green-100 text-green-800';
      case 'Closed': return 'bg-gray-100 text-gray-800';
      case 'Cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status?: string) => {
    switch (status) {
      case 'Open': return 'Mở';
      case 'Completed': return 'Hoàn thành';
      case 'Closed': return 'Đóng';
      case 'Cancelled': return 'Đã hủy';
      default: return status || 'N/A';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  };

  // Statistics
  const today = new Date().toISOString().split('T')[0];
  const todayEvents = events?.filter(e => e.starts_on?.startsWith(today)).length || 0;
  const openEvents = events?.filter(e => e.status === 'Open').length || 0;
  const completedEvents = events?.filter(e => e.status === 'Completed').length || 0;
  const meetingEvents = events?.filter(e => e.event_category === 'Meeting').length || 0;

  const handleCreateEvent = () => {
    setSelectedEvent(null);
    setIsModalOpen(true);
  };

  const handleEditEvent = (event: Event) => {
    setSelectedEvent(event);
    setIsModalOpen(true);
  };

  const handleDeleteEvent = async (eventName: string) => {
    if (window.confirm('Bạn có chắc chắn muốn xóa cuộc họp này?')) {
      try {
        await deleteDoc('Event', eventName);
        mutate(); // Refresh the list
      } catch (error) {
        console.error('Error deleting event:', error);
        alert('Có lỗi khi xóa cuộc họp');
      }
    }
  };

  const handleModalSuccess = () => {
    mutate(); // Refresh the list
  };

  return (
    <div className="space-y-6">
      {/* Create Modal */}
      {isModalOpen && !selectedEvent && (
        <CreateEventModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleModalSuccess}
        />
      )}

      {/* Edit Modal */}
      {isModalOpen && selectedEvent && (
        <EditEventModal 
          isOpen={isModalOpen}
          event={selectedEvent}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleModalSuccess}
        />
      )}

      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Lịch họp</h1>
          <p className="text-gray-600">Quản lý cuộc họp và sự kiện</p>
        </div>
        <div className="flex space-x-3">
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded text-sm transition-colors ${
                viewMode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
              }`}
            >
              Danh sách
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1 rounded text-sm transition-colors ${
                viewMode === 'calendar' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
              }`}
            >
              Lịch
            </button>
          </div>
          {canManageEvents && (
            <button 
              onClick={handleCreateEvent}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Tạo cuộc họp
            </button>
          )}
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <Calendar className="h-8 w-8 text-blue-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Hôm nay</p>
              <p className="text-2xl font-bold text-gray-900">{todayEvents}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <Clock className="h-8 w-8 text-green-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Đang mở</p>
              <p className="text-2xl font-bold text-gray-900">{openEvents}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <CheckCircle className="h-8 w-8 text-purple-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Đã hoàn thành</p>
              <p className="text-2xl font-bold text-gray-900">{completedEvents}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <FileText className="h-8 w-8 text-red-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Cuộc họp</p>
              <p className="text-2xl font-bold text-gray-900">{meetingEvents}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search Bar */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Tìm kiếm cuộc họp..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          
          {/* Type Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Loại:</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {meetingTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Trạng thái:</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Tất cả</option>
              <option value="Open">Mở</option>
              <option value="Completed">Hoàn thành</option>
              <option value="Closed">Đóng</option>
              <option value="Cancelled">Đã hủy</option>
            </select>
          </div>

          {/* Team Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Team:</label>
            <select
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Tất cả</option>
              {teams?.map((team: any) => (
                <option key={team.name} value={team.name}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>

          {/* Clear Filters */}
          {(searchTerm || selectedType !== 'all' || selectedStatus !== 'all' || selectedTeam !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedType('all');
                setSelectedStatus('all');
                setSelectedTeam('all');
              }}
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 underline whitespace-nowrap"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
        
        {/* Results Count */}
        <div className="mt-4 text-sm text-gray-600">
          Hiển thị {filteredEvents.length} cuộc họp
          {searchTerm && (
            <span> cho "{searchTerm}"</span>
          )}
        </div>
      </div>

      {/* Meetings Content */}
      {viewMode === 'list' ? (
        <div className="space-y-4">
          {isLoading ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
              <p className="text-gray-500">Đang tải...</p>
            </div>
          ) : error ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
              <p className="text-red-500">Có lỗi khi tải dữ liệu</p>
            </div>
          ) : paginatedEvents.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
              <div className="text-gray-400 mb-4">
                <Calendar className="h-12 w-12 mx-auto" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Không tìm thấy cuộc họp</h3>
              <p className="text-gray-500">
                {searchTerm 
                  ? "Thay đổi từ khóa tìm kiếm hoặc bộ lọc để xem kết quả khác"
                  : "Chưa có cuộc họp nào được tạo"
                }
              </p>
            </div>
          ) : (
            <>
              {paginatedEvents.map((event) => {
                const duration = event.ends_on ? EventService.calculateDuration(event.starts_on, event.ends_on) : 60;
                
                return (
                  <div key={event.name} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 
                            className="text-lg font-semibold text-gray-900 hover:text-blue-600 cursor-pointer transition-colors"
                            onClick={() => navigate(`/meetings/${event.name}`)}
                          >
                            {event.subject}
                          </h3>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTypeColor(event.event_category)}`}>
                            {event.event_category || 'N/A'}
                          </span>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(event.status)}`}>
                            {getStatusText(event.status)}
                          </span>
                        </div>
                        
                        {event.description && (
                          <p className="text-gray-600 mb-3 line-clamp-2">
                            {stripHtmlAndTruncate(event.description, 100)}
                          </p>
                        )}
                        
                        {/* Project Reference */}
                        {event.reference_doctype === 'Project' && event.reference_docname && (
                          <div className="mb-3">
                            <span className="text-sm text-gray-600">Dự án: </span>
                            <span className="text-sm font-medium text-blue-600">{event.reference_docname}</span>
                          </div>
                        )}

                        {/* Repeat Event Info */}
                        {event.repeat_this_event === 1 && (
                          <div className="mb-3 flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">
                              🔁 Lặp lại {event.repeat_on || 'N/A'}
                            </span>
                            {event.repeat_till && (
                              <span className="text-xs text-gray-500">
                                đến {new Date(event.repeat_till).toLocaleDateString('vi-VN')}
                              </span>
                            )}
                          </div>
                        )}
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm text-gray-500">
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-2" />
                            {formatDate(event.starts_on)}
                          </div>
                          <div className="flex items-center">
                            <Clock className="h-4 w-4 mr-2" />
                            {formatTime(event.starts_on)} ({duration} phút)
                          </div>
                          <div className="flex items-center">
                            {event.google_meet_link ? (
                              <Video className="h-4 w-4 mr-2" />
                            ) : (
                              <MapPin className="h-4 w-4 mr-2" />
                            )}
                            {event.google_meet_link ? 'Google Meet' : 'Tại văn phòng'}
                          </div>
                        </div>
                        
                        {/* Reference Information */}
                        {event.reference_doctype && event.reference_docname && (
                          <div className="mt-4">
                            <p className="text-sm text-gray-600 mb-2">
                              {event.reference_doctype === 'Team' ? 'Team:' : 
                               event.reference_doctype === 'Project' ? 'Dự án:' : 
                               'Reference Document:'}
                            </p>
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex px-3 py-1 text-sm rounded-md font-medium ${
                                event.reference_doctype === 'Team' ? 'bg-purple-50 text-purple-700' :
                                event.reference_doctype === 'Project' ? 'bg-blue-50 text-blue-700' :
                                'bg-gray-50 text-gray-700'
                              }`}>
                                {event.reference_docname}
                              </span>
                              <span className="text-xs text-gray-500">
                                ({event.reference_doctype})
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      <div className="flex flex-col space-y-2 ml-4">
                        {event.google_meet_link && (
                          <a
                            href={event.google_meet_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm flex items-center gap-1"
                          >
                            <Video className="h-3 w-3" />
                            Tham gia
                          </a>
                        )}
                        {canManageEvents && (
                          <>
                            <button 
                              onClick={() => handleEditEvent(event)}
                              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded text-sm"
                            >
                              Chỉnh sửa
                            </button>
                            <button 
                              onClick={() => handleDeleteEvent(event.name)}
                              className="bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1 rounded text-sm"
                            >
                              Xóa
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              
              {/* Pagination */}
              {totalPages > 1 && (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-gray-500">
                      Hiển thị {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, filteredEvents.length)} trong số {filteredEvents.length} cuộc họp
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                        className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Trước
                      </button>
                      <span className="text-sm text-gray-600">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                        disabled={currentPage === totalPages}
                        className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Sau
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Lịch cuộc họp</h3>
          {isLoading ? (
            <div className="h-96 bg-gray-50 rounded-lg flex items-center justify-center">
              <p className="text-gray-500">Đang tải lịch...</p>
            </div>
          ) : events && events.length > 0 ? (
            <EventsCalendar 
              events={events} 
              onSelectEvent={(event) => navigate(`/meetings/${event.name}`)}
            />
          ) : (
            <div className="h-96 bg-gray-50 rounded-lg flex items-center justify-center">
              <div className="text-center">
                <Calendar className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">Chưa có sự kiện nào</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upcoming Meetings Sidebar */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Cuộc họp sắp tới</h3>
        <div className="space-y-3">
          {events && events.filter(e => e.status === 'Open').slice(0, 3).map((event) => (
            <div key={event.name} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
              <div className="flex-shrink-0">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{event.subject}</p>
                <p className="text-xs text-gray-500">{formatDate(event.starts_on)} - {formatTime(event.starts_on)}</p>
              </div>
            </div>
          ))}
          {(!events || events.filter(e => e.status === 'Open').length === 0) && (
            <p className="text-sm text-gray-500 text-center py-4">Không có cuộc họp sắp tới</p>
          )}
        </div>
      </div>
    </div>
  );
};
