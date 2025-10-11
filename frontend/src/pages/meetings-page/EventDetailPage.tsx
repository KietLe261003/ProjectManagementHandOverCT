import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useFrappeGetDoc, useFrappeGetDocList } from 'frappe-react-sdk';
import { 
  Calendar, Clock, Users, Video, FileText, 
  Edit, Trash2, ArrowLeft, Tag, Repeat, CheckCircle,
  AlertCircle, Paperclip, Upload, Download, X
} from 'lucide-react';
import type { Event } from '@/types/Desk/Event';
import { useDeleteEvent } from '@/services/eventService';
import { EventModal } from './EventModal';
import { Button } from '@/components/ui/button';
import { CommentList } from '@/components';
import { useUserRoles } from '@/hooks/useUserRoles';

export const EventDetailPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const { deleteDoc } = useDeleteEvent();
  
  // Check user roles for permissions
  const { roles, hasProjectsManager, isAdministrator } = useUserRoles();
  const canManageEvents = isAdministrator || 
                         hasProjectsManager || 
                         roles.includes('Project Manager') || 
                         roles.includes('Projects Manager');

  // Fetch event details
  const { data: event, isLoading, error, mutate } = useFrappeGetDoc<Event>(
    'Event',
    eventId || ''
  );

  // Fetch user details for participants
  const { data: users } = useFrappeGetDocList('User', {
    fields: ['name', 'full_name', 'email', 'user_image'],
    limit: 1000
  });

  // Fetch project details for links
  const { data: projects } = useFrappeGetDocList('Project', {
    fields: ['name', 'project_name', 'status', 'percent_complete'],
    limit: 1000
  });

  // Fetch files attached to this event
  const { data: files, mutate: mutateFiles } = useFrappeGetDocList('File', {
    fields: ['name', 'file_name', 'file_url', 'file_size', 'modified'],
    filters: [
      ['attached_to_doctype', '=', 'Event'],
      ['attached_to_name', '=', eventId || '']
    ],
    limit: 100
  });

  const handleDelete = async () => {
    if (!event) return;
    
    if (window.confirm(`Bạn có chắc chắn muốn xóa cuộc họp "${event.subject}"?`)) {
      try {
        await deleteDoc('Event', event.name);
        navigate('/meetings');
      } catch (error) {
        console.error('Error deleting event:', error);
        alert('Có lỗi xảy ra khi xóa cuộc họp');
      }
    }
  };

  const handleEdit = () => {
    setIsEditModalOpen(true);
  };

  const handleModalSuccess = () => {
    mutate();
    setIsEditModalOpen(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !event) return;

    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('doctype', 'Event');
      formData.append('docname', event.name);
      formData.append('is_private', '0');

      const response = await fetch('/api/method/upload_file', {
        method: 'POST',
        body: formData,
        headers: {
          'X-Frappe-CSRF-Token': document.cookie.split('csrf_token=')[1]?.split(';')[0] || ''
        }
      });

      if (response.ok) {
        mutateFiles();
        alert('File đã được upload thành công!');
      } else {
        throw new Error('Upload failed');
      }
    } catch (error) {
      console.error('Error uploading file:', error);
      alert('Có lỗi xảy ra khi upload file');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleFileDelete = async (fileName: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa file này?')) return;

    try {
      const response = await fetch(`/api/method/frappe.client.delete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Frappe-CSRF-Token': document.cookie.split('csrf_token=')[1]?.split(';')[0] || ''
        },
        body: JSON.stringify({
          doctype: 'File',
          name: fileName
        })
      });

      if (response.ok) {
        mutateFiles();
        alert('File đã được xóa!');
      } else {
        throw new Error('Delete failed');
      }
    } catch (error) {
      console.error('Error deleting file:', error);
      alert('Có lỗi xảy ra khi xóa file');
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Đang tải...</p>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <p className="text-gray-600">Không tìm thấy cuộc họp</p>
          <Button onClick={() => navigate('/meetings')} className="mt-4">
            Quay lại danh sách
          </Button>
        </div>
      </div>
    );
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short'
    });
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'Open': return 'bg-blue-100 text-blue-800';
      case 'Completed': return 'bg-green-100 text-green-800';
      case 'Cancelled': return 'bg-red-100 text-red-800';
      case 'Closed': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getCategoryIcon = (category?: string) => {
    switch (category) {
      case 'Meeting': return <Users className="h-5 w-5" />;
      case 'Event': return <Calendar className="h-5 w-5" />;
      case 'Call': return <Video className="h-5 w-5" />;
      default: return <FileText className="h-5 w-5" />;
    }
  };

  const eventParticipants = event.event_participants || [];
  const eventProjects = event.links?.filter(link => link.link_doctype === 'Project') || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/meetings')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{event.subject}</h1>
                <div className="flex items-center gap-3 mt-2">
                  <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(event.status)}`}>
                    <CheckCircle className="h-3 w-3" />
                    {event.status}
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                    {getCategoryIcon(event.event_category)}
                    {event.event_category}
                  </span>
                  {event.event_type && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                      <Tag className="h-3 w-3" />
                      {event.event_type}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {canManageEvents && (
                <>
                  <Button onClick={handleEdit} variant="outline">
                    <Edit className="h-4 w-4 mr-2" />
                    Chỉnh sửa
                  </Button>
                  <Button onClick={handleDelete} variant="outline" className="text-red-600 hover:bg-red-50">
                    <Trash2 className="h-4 w-4 mr-2" />
                    Xóa
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Date & Time */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Thời gian</h2>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-sm text-gray-500">Ngày</p>
                    <p className="text-base font-medium text-gray-900">{formatDate(event.starts_on)}</p>
                  </div>
                </div>

                {!event.all_day && (
                  <>
                    <div className="flex items-start gap-3">
                      <Clock className="h-5 w-5 text-gray-400 mt-0.5" />
                      <div>
                        <p className="text-sm text-gray-500">Bắt đầu</p>
                        <p className="text-base font-medium text-gray-900">{formatTime(event.starts_on)}</p>
                      </div>
                    </div>

                    {event.ends_on && (
                      <div className="flex items-start gap-3">
                        <Clock className="h-5 w-5 text-gray-400 mt-0.5" />
                        <div>
                          <p className="text-sm text-gray-500">Kết thúc</p>
                          <p className="text-base font-medium text-gray-900">{formatTime(event.ends_on)}</p>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {event.all_day === 1 && (
                  <div className="flex items-center gap-2 text-sm text-blue-600 bg-blue-50 px-3 py-2 rounded">
                    <CheckCircle className="h-4 w-4" />
                    Cả ngày
                  </div>
                )}
              </div>
            </div>

            {/* Repeat Event Info */}
            {event.repeat_this_event === 1 && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Repeat className="h-5 w-5" />
                  Lặp lại sự kiện
                </h2>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-500">Chu kỳ lặp lại</p>
                    <p className="text-base font-medium text-gray-900">{event.repeat_on}</p>
                  </div>
                  
                  {event.repeat_on === 'Weekly' && (
                    <div>
                      <p className="text-sm text-gray-500 mb-2">Các ngày trong tuần</p>
                      <div className="flex flex-wrap gap-2">
                        {event.monday === 1 && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Thứ 2</span>}
                        {event.tuesday === 1 && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Thứ 3</span>}
                        {event.wednesday === 1 && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Thứ 4</span>}
                        {event.thursday === 1 && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Thứ 5</span>}
                        {event.friday === 1 && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Thứ 6</span>}
                        {event.saturday === 1 && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Thứ 7</span>}
                        {event.sunday === 1 && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">CN</span>}
                      </div>
                    </div>
                  )}

                  {event.repeat_till && (
                    <div>
                      <p className="text-sm text-gray-500">Lặp đến ngày</p>
                      <p className="text-base font-medium text-gray-900">{formatDate(event.repeat_till)}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Description */}
            {event.description && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Mô tả</h2>
                <div 
                  className="prose max-w-none text-gray-700"
                  dangerouslySetInnerHTML={{ __html: event.description }}
                />
              </div>
            )}

            {/* Related Projects */}
            {eventProjects.length > 0 && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Dự án liên quan ({eventProjects.length})
                </h2>
                <div className="space-y-3">
                  {eventProjects.map((link, index) => {
                    const project = projects?.find(p => p.name === link.link_name);
                    const progress = project?.percent_complete || 0;
                    
                    return (
                      <div 
                        key={index}
                        className="p-4 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
                        onClick={() => navigate(`/projects/${link.link_name}`)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <FileText className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {project?.project_name || link.link_name}
                              </p>
                              {project?.status && (
                                <span className="inline-block mt-1 px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded">
                                  {project.status}
                                </span>
                              )}
                            </div>
                          </div>
                          
                          {/* Progress */}
                          <div className="flex-shrink-0 w-24">
                            <div className="text-xs text-gray-600 mb-1 text-right">{progress}%</div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div 
                                className="bg-blue-600 h-2 rounded-full transition-all"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* File Attachments */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Paperclip className="h-5 w-5" />
                  File đính kèm ({files?.length || 0})
                </h2>
                <label className="cursor-pointer">
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleFileUpload}
                    disabled={uploadingFile}
                  />
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                    <Upload className="h-4 w-4" />
                    {uploadingFile ? 'Đang tải...' : 'Tải lên'}
                  </div>
                </label>
              </div>

              {files && files.length > 0 ? (
                <div className="space-y-2">
                  {files.map((file: any) => (
                    <div 
                      key={file.name}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <FileText className="h-5 w-5 text-gray-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {file.file_name}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span>{formatFileSize(file.file_size)}</span>
                            <span>•</span>
                            <span>{new Date(file.modified).toLocaleDateString('vi-VN')}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={file.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 hover:bg-blue-100 rounded transition-colors"
                          title="Tải xuống"
                        >
                          <Download className="h-4 w-4 text-blue-600" />
                        </a>
                        <button
                          onClick={() => handleFileDelete(file.name)}
                          className="p-2 hover:bg-red-100 rounded transition-colors"
                          title="Xóa"
                        >
                          <X className="h-4 w-4 text-red-600" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center py-4">
                  Chưa có file đính kèm
                </p>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Participants */}
            {eventParticipants.length > 0 && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Người tham gia ({eventParticipants.length})
                </h2>
                <div className="space-y-3">
                  {eventParticipants.map((participant, index) => {
                    const user = users?.find(u => u.name === participant.reference_docname);
                    return (
                      <div key={index} className="flex items-center gap-3">
                        {user?.user_image ? (
                          <img 
                            src={user.user_image} 
                            alt={user.full_name || user.name}
                            className="h-10 w-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <span className="text-sm font-medium text-blue-600">
                              {(user?.full_name || user?.name || 'U')[0].toUpperCase()}
                            </span>
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {user?.full_name || user?.name || participant.reference_docname}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {user?.email || participant.email}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Team Reference */}
            {event.reference_doctype === 'Team' && event.reference_docname && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Team liên quan
                </h2>
                <div 
                  className="p-3 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
                  onClick={() => window.open(`/app/team/${event.reference_docname}`, '_blank')}
                >
                  <p className="text-sm font-medium text-blue-900">
                    {event.reference_docname}
                  </p>
                </div>
              </div>
            )}

            {/* Additional Info */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Thông tin bổ sung</h2>
              <div className="space-y-3 text-sm">
                {event.color && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Màu sắc</span>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-6 h-6 rounded border border-gray-300"
                        style={{ backgroundColor: event.color }}
                      />
                      <span className="text-gray-900">{event.color}</span>
                    </div>
                  </div>
                )}
                
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Tạo bởi</span>
                  <span className="text-gray-900">{event.owner}</span>
                </div>

                {event.modified_by && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Cập nhật bởi</span>
                    <span className="text-gray-900">{event.modified_by}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      <CommentList referenceDoctype="Event" referenceName={event.name} />
      </div>

      {/* Edit Modal */}
      <EventModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={handleModalSuccess}
        event={event}
      />
    </div>
  );
};
