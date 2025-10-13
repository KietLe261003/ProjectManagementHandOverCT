import React, { useState, useEffect } from 'react';
import type { Event } from '@/types/Desk/Event';
import { useUpdateEvent } from '@/services/eventService';
import { useFrappeGetDocList, useFrappeGetDoc } from 'frappe-react-sdk';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CKEditor } from '@ckeditor/ckeditor5-react';
import ClassicEditor from '@ckeditor/ckeditor5-build-classic';
import { Combobox } from '@/components/input/Combobox';
import { Trash2, Plus } from 'lucide-react';

function Base64UploadPlugin(editor: any) {
  const fileRepository = editor.plugins.get('FileRepository');
  fileRepository.createUploadAdapter = (loader: any) => {
    return {
      upload: () =>
        loader.file.then(
          (file: File) =>
            new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve({ default: reader.result });
              reader.readAsDataURL(file);
            })
        ),
      abort: () => {}
    };
  };
}

interface EditEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  event: Event; // Required - event to edit
}

export const EditEventModal: React.FC<EditEventModalProps> = ({ isOpen, onClose, onSuccess, event }) => {
  const { updateDoc, loading: updating, error: updateError } = useUpdateEvent();
  
  // Fetch users for participants
  const { data: users } = useFrappeGetDocList('User', {
    fields: ['name', 'email', 'full_name'],
    filters: [['enabled', '=', 1]],
    limit: 1000
  });

  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  
  // Fetch team details when a team is selected (using GetDoc to get child table data)
  const { data: selectedTeamData } = useFrappeGetDoc('Team', selectedTeamId || undefined);

  // Fetch projects for the selected team (only Open projects when team is selected)
  const { data: teamProjects } = useFrappeGetDocList('Project', {
    fields: ['name', 'project_name', 'status'],
    filters: selectedTeamId ? [
      ['team', '=', selectedTeamId],
      ['status', '=', 'Open']
    ] : undefined,
    limit: 1000
  }, selectedTeamId ? undefined : { enabled: false }); // Disable query when no team selected

  const [formData, setFormData] = useState<Partial<Event>>({
    subject: '',
    event_category: 'Meeting',
    event_type: 'Public', // Mặc định Public
    starts_on: '',
    ends_on: '',
    status: 'Open',
    description: '',
    all_day: 0,
    add_video_conferencing: 0,
    event_participants: [],
    reference_doctype: 'Team',
    reference_docname: '',
    repeat_this_event: 0,
    repeat_on: '',
    repeat_till: '',
    monday: 0,
    tuesday: 0,
    wednesday: 0,
    thursday: 0,
    friday: 0,
    saturday: 0,
    sunday: 0
  });

  const [selectedParticipants, setSelectedParticipants] = useState<Array<{
    reference_doctype: string;
    reference_docname: string;
    email: string;
  }>>([]);
  
  const [selectedProjects, setSelectedProjects] = useState<Array<{
    link_doctype: string;
    link_name: string;
  }>>([]);
  
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');

  // Initialize form with event data when modal opens
  useEffect(() => {
    if (isOpen && event) {
      // Load event data into form
      setFormData({
        subject: event.subject || '',
        event_category: event.event_category || 'Meeting',
        event_type: 'Public', // Luôn Public
        starts_on: event.starts_on || '',
        ends_on: event.ends_on || '',
        status: event.status || 'Open',
        description: event.description || '',
        all_day: event.all_day || 0,
        add_video_conferencing: event.add_video_conferencing || 0,
        event_participants: event.event_participants || [],
        reference_doctype: event.reference_doctype || 'Team',
        reference_docname: event.reference_docname || '',
        repeat_this_event: event.repeat_this_event || 0,
        repeat_on: event.repeat_on || '',
        repeat_till: event.repeat_till || '',
        monday: event.monday || 0,
        tuesday: event.tuesday || 0,
        wednesday: event.wednesday || 0,
        thursday: event.thursday || 0,
        friday: event.friday || 0,
        saturday: event.saturday || 0,
        sunday: event.sunday || 0,
        color: event.color || '#3b82f6'
      });

      // Parse start date/time
      if (event.starts_on) {
        const startDateTime = new Date(event.starts_on);
        setStartDate(startDateTime.toISOString().split('T')[0]);
        setStartTime(startDateTime.toTimeString().slice(0, 5));
      }

      // Parse end date/time
      if (event.ends_on) {
        const endDateTime = new Date(event.ends_on);
        setEndDate(endDateTime.toISOString().split('T')[0]);
        setEndTime(endDateTime.toTimeString().slice(0, 5));
      }

      // Set team ID
      if (event.reference_docname) {
        setSelectedTeamId(event.reference_docname);
      }

      // Load participants
      if (event.event_participants && Array.isArray(event.event_participants)) {
        setSelectedParticipants(event.event_participants.map((p: any) => ({
          reference_doctype: p.reference_doctype || 'User',
          reference_docname: p.reference_docname || '',
          email: p.email || ''
        })));
      }

      // Load linked projects
      if (event.links && Array.isArray(event.links)) {
        const projectLinks = event.links.filter((l: any) => l.link_doctype === 'Project');
        setSelectedProjects(projectLinks.map((l: any) => ({
          link_doctype: l.link_doctype,
          link_name: l.link_name
        })));
      }
    }
  }, [isOpen, event]);

  // Auto-reload team members when team is changed (FIX: Removed !event condition)
  useEffect(() => {
    if (selectedTeamData) {
      // Load team members as participants
      if (selectedTeamData.team_member && Array.isArray(selectedTeamData.team_member)) {
        const teamMembers = selectedTeamData.team_member.map((member: any) => {
          const user = users?.find((u: any) => u.name === member.user);
          return {
            reference_doctype: 'User',
            reference_docname: member.user || '',
            email: user?.email || ''
          };
        }).filter((p: any) => p.reference_docname); // Remove empty entries
        
        setSelectedParticipants(teamMembers);
      }
    }
  }, [selectedTeamData, users]); // FIXED: Removed !event condition to allow reload during edit

  // Clear projects when team is deselected
  useEffect(() => {
    if (!selectedTeamId) {
      setSelectedProjects([]);
      setSelectedParticipants([]);
    }
  }, [selectedTeamId]);

  // Auto-load projects as links when team is selected or changed
  useEffect(() => {
    if (teamProjects && teamProjects.length > 0 && selectedTeamId) {
      const projectLinks = teamProjects.map((project: any) => ({
        link_doctype: 'Project',
        link_name: project.name
      }));
      
      setSelectedProjects(projectLinks);
    }
  }, [teamProjects, selectedTeamId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      // Combine date and time
      const starts_on = `${startDate} ${startTime}:00`;
      const ends_on = formData.all_day ? undefined : `${endDate} ${endTime}:00`;

      // Validate: Start time must be before end time
      if (!formData.all_day && ends_on) {
        const startDateTime = new Date(starts_on);
        const endDateTime = new Date(ends_on);
        
        if (startDateTime >= endDateTime) {
          alert('Giờ bắt đầu phải trước giờ kết thúc!');
          return;
        }
      }

      const eventData: Partial<Event> = {
        ...formData,
        starts_on,
        ends_on,
        event_participants: selectedParticipants as any,
        links: selectedProjects as any
      };

      await updateDoc('Event', event.name, eventData as Event);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error updating event:', error);
    }
  };

  const addParticipant = () => {
    setSelectedParticipants([
      ...selectedParticipants,
      { reference_doctype: 'User', reference_docname: '', email: '' }
    ]);
  };

  const removeParticipant = (index: number) => {
    setSelectedParticipants(selectedParticipants.filter((_, i) => i !== index));
  };

  const updateParticipant = (index: number, userId: string) => {
    const user = users?.find((u: any) => u.name === userId);
    if (user) {
      const updated = [...selectedParticipants];
      updated[index] = {
        reference_doctype: 'User',
        reference_docname: user.name,
        email: user.email
      };
      setSelectedParticipants(updated);
    }
  };

  const addProject = () => {
    setSelectedProjects([
      ...selectedProjects,
      { link_doctype: 'Project', link_name: '' }
    ]);
  };

  const removeProject = (index: number) => {
    setSelectedProjects(selectedProjects.filter((_, i) => i !== index));
  };

  const updateProject = (index: number, projectId: string) => {
    const updated = [...selectedProjects];
    updated[index] = {
      link_doctype: 'Project',
      link_name: projectId
    };
    setSelectedProjects(updated);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] min-w-[90vw] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa cuộc họp</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Subject */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tiêu đề <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Nhập tiêu đề cuộc họp"
            />
          </div>

          {/* Event Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Loại sự kiện
            </label>
            <select
              value={formData.event_category}
              onChange={(e) => setFormData({ ...formData, event_category: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="Event">Event</option>
              <option value="Meeting">Meeting</option>
              <option value="Call">Call</option>
              <option value="Sent/Received Email">Sent/Received Email</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Date and Time */}
          <div>
            <div className="flex items-center mb-3">
              <input
                type="checkbox"
                id="all_day"
                checked={formData.all_day === 1}
                onChange={(e) => setFormData({ ...formData, all_day: e.target.checked ? 1 : 0 })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="all_day" className="ml-2 text-sm text-gray-700">
                Cả ngày
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Bắt đầu <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {formData.all_day !== 1 && (
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  )}
                </div>
              </div>

              {formData.all_day !== 1 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kết thúc
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Trạng thái
            </label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="Open">Open</option>
              <option value="Completed">Completed</option>
              <option value="Closed">Closed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          {/* Team Reference */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Team liên quan
            </label>
            
            <Combobox
              doctype="Team"
              fields={['name']}
              displayField="name"
              valueField="name"
              value={formData.reference_docname || ''}
              onChange={(value) => {
                setFormData({ 
                  ...formData, 
                  reference_doctype: 'Team',
                  reference_docname: value 
                });
                setSelectedTeamId(value); // Trigger loading team members and projects
              }}
              placeholder="Chọn team..."
              className="w-full"
            />
            
            <p className="mt-1 text-xs text-gray-500">
              Liên kết cuộc họp với team cụ thể. Khi chọn team, các thành viên sẽ tự động được thêm vào danh sách người tham gia và các dự án của team sẽ được liên kết.
            </p>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mô tả
            </label>
            <div className="border border-gray-300 rounded-lg overflow-hidden">
              <CKEditor
                editor={ClassicEditor as any}
                data={formData.description || ''}
                onChange={(_, editor) => {
                  const data = editor.getData();
                  setFormData({ ...formData, description: data });
                }}
                config={{
                  extraPlugins: [Base64UploadPlugin],
                  placeholder: 'Nhập mô tả chi tiết cuộc họp...',
                }}
              />
            </div>
          </div>

          {/* Projects Table */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Các dự án liên quan
            </label>
            
            <div className="border border-gray-300 rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                      No.
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                      Link Document Type <span className="text-red-500">*</span>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Link Name <span className="text-red-500">*</span>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Project Name
                    </th>
                    <th className="px-4 py-3 w-12"></th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {selectedProjects.map((project, index) => {
                    const projectData = teamProjects?.find((p: any) => p.name === project.link_name);
                    const displayName = projectData?.name || projectData?.project_name || project.link_name || 'Chọn dự án...';
                    const projectTitle = projectData?.project_name || projectData?.name || '';
                    
                    return (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                          {index + 1}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                          Project
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Combobox
                            doctype="Project"
                            fields={['name', 'project_name']}
                            filters={selectedTeamId ? [['team', '=', selectedTeamId]] : undefined}
                            displayField="name"
                            valueField="name"
                            value={project.link_name}
                            onChange={(value) => updateProject(index, value)}
                            placeholder={displayName}
                            className="w-full"
                          />
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700">
                          <div className="max-w-xs truncate" title={projectTitle}>
                            {projectTitle}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right text-sm">
                          <button
                            type="button"
                            onClick={() => removeProject(index)}
                            className="text-red-600 hover:text-red-800 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            <button
              type="button"
              onClick={addProject}
              className="mt-2 px-3 py-1.5 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors flex items-center gap-1"
            >
              <Plus className="h-4 w-4" />
              Add Row
            </button>
          </div>

          {/* Participants */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Người tham gia
            </label>
            
            <div className="border border-gray-300 rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                      No.
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Reference Document Type <span className="text-red-500">*</span>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Reference Name <span className="text-red-500">*</span>
                    </th>
                    <th className="px-4 py-3 w-12"></th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {selectedParticipants.map((participant, index) => {
                    const user = users?.find((u: any) => u.name === participant.reference_docname);
                    const displayName = user?.full_name || user?.name || participant.reference_docname || participant.email || 'Chọn người tham gia...';
                    
                    return (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                          {index + 1}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                          User
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Combobox
                            doctype="User"
                            fields={['name', 'email', 'full_name']}
                            filters={[['enabled', '=', 1]]}
                            displayField="full_name"
                            valueField="name"
                            value={participant.reference_docname}
                            onChange={(value) => updateParticipant(index, value)}
                            placeholder={displayName}
                            className="w-full"
                          />
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right text-sm">
                          <button
                            type="button"
                            onClick={() => removeParticipant(index)}
                            className="text-red-600 hover:text-red-800 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            <button
              type="button"
              onClick={addParticipant}
              className="mt-2 px-3 py-1.5 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors flex items-center gap-1"
            >
              <Plus className="h-4 w-4" />
              Add Row
            </button>
          </div>

          {/* Color */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Màu sắc
            </label>
            <input
              type="color"
              value={formData.color || '#3b82f6'}
              onChange={(e) => setFormData({ ...formData, color: e.target.value })}
              className="h-10 w-20 border border-gray-300 rounded cursor-pointer"
            />
          </div>

          {/* Error Display */}
          {updateError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {updateError.message || 'Có lỗi xảy ra'}
            </div>
          )}

          {/* Actions */}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={updating}>
              {updating ? 'Đang cập nhật...' : 'Cập nhật'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
