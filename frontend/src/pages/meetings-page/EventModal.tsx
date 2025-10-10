import React, { useState, useEffect } from 'react';
import type { Event } from '@/types/Desk/Event';
import { useCreateEvent, useUpdateEvent } from '@/services/eventService';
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

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  event?: Event | null;
}

export const EventModal: React.FC<EventModalProps> = ({ isOpen, onClose, onSuccess, event }) => {
  const { createDoc, loading: creating, error: createError } = useCreateEvent();
  const { updateDoc, loading: updating, error: updateError } = useUpdateEvent();
  
  // Fetch users for participants
  const { data: users } = useFrappeGetDocList('User', {
    fields: ['name', 'email', 'full_name'],
    filters: [['enabled', '=', 1]],
    limit: 1000
  });

  const isEditing = !!event;
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  
  // Fetch team details when a team is selected (using GetDoc to get child table data)
  const { data: selectedTeamData } = useFrappeGetDoc('Team', selectedTeamId || undefined);
  console.log('Selected Team Data:', selectedTeamData);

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
    event_type: 'Public',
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

  useEffect(() => {
    if (event) {
      setFormData({
        subject: event.subject,
        event_category: event.event_category || 'Meeting',
        event_type: event.event_type,
        status: event.status || 'Open',
        description: event.description || '',
        all_day: event.all_day || 0,
        add_video_conferencing: event.add_video_conferencing || 0,
        color: event.color,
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
        sunday: event.sunday || 0
      });

      // Set team ID to load team data
      if (event.reference_doctype === 'Team' && event.reference_docname) {
        setSelectedTeamId(event.reference_docname);
      }

      // Parse dates
      if (event.starts_on) {
        const start = new Date(event.starts_on);
        setStartDate(start.toISOString().split('T')[0]);
        setStartTime(start.toTimeString().slice(0, 5));
      }
      if (event.ends_on) {
        const end = new Date(event.ends_on);
        setEndDate(end.toISOString().split('T')[0]);
        setEndTime(end.toTimeString().slice(0, 5));
      }

      // Set participants
      const participants = event.event_participants?.map(p => ({
        reference_doctype: p.reference_doctype || 'User',
        reference_docname: p.reference_docname || '',
        email: p.email || ''
      })) || [];
      setSelectedParticipants(participants);

      // Set projects from links
      const projects = event.links?.filter((link: any) => link.link_doctype === 'Project').map((link: any) => ({
        link_doctype: 'Project',
        link_name: link.link_name
      })) || [];
      setSelectedProjects(projects);
    } else {
      // Reset form for new event
      const now = new Date();
      setStartDate(now.toISOString().split('T')[0]);
      setStartTime(now.toTimeString().slice(0, 5));
      const later = new Date(now.getTime() + 60 * 60 * 1000); // +1 hour
      setEndDate(later.toISOString().split('T')[0]);
      setEndTime(later.toTimeString().slice(0, 5));
      setSelectedParticipants([]);
      setSelectedProjects([]);
      setSelectedTeamId('');
    }
  }, [event]);

  // Auto-load team members and projects when team is selected
  useEffect(() => {
    // Only auto-load team members for new events (not when editing)
    if (!event && selectedTeamData) {
      console.log('Team data loaded:', selectedTeamData);
      
      // Load team members as participants
      if (selectedTeamData.team_member && Array.isArray(selectedTeamData.team_member)) {
        console.log('Team members:', selectedTeamData.team_member);
        const teamMembers = selectedTeamData.team_member.map((member: any) => {
          const user = users?.find((u: any) => u.name === member.user);
          console.log('Processing member:', member, 'Found user:', user);
          return {
            reference_doctype: 'User',
            reference_docname: member.user || '',
            email: user?.email || ''
          };
        }).filter((p: any) => p.reference_docname); // Remove empty entries
        
        console.log('Final team members to set:', teamMembers);
        setSelectedParticipants(teamMembers);
      } else {
        console.log('No team members found or not an array');
      }
    }
  }, [selectedTeamData, users, event]);

  // Clear projects when team is deselected (for new events)
  useEffect(() => {
    if (!event && !selectedTeamId) {
      setSelectedProjects([]);
      setSelectedParticipants([]);
    }
  }, [selectedTeamId, event]);

  // Auto-load projects as links when team is selected (only for new events)
  useEffect(() => {
    // Only auto-load if not editing an existing event
    if (!event && teamProjects && teamProjects.length > 0 && selectedTeamId) {
      const projectLinks = teamProjects.map((project: any) => ({
        link_doctype: 'Project',
        link_name: project.name
      }));
      
      setSelectedProjects(projectLinks);
    }
  }, [teamProjects, selectedTeamId, event]);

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

      if (isEditing && event) {
        await updateDoc('Event', event.name, eventData);
      } else {
        await createDoc('Event', eventData as Event);
      }

      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error saving event:', error);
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
          <DialogTitle>
            {isEditing ? 'Chỉnh sửa cuộc họp' : 'Tạo cuộc họp mới'}
          </DialogTitle>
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

          {/* Event Category and Type */}
          <div className="grid grid-cols-2 gap-4">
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

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Quyền riêng tư
              </label>
              <select
                value={formData.event_type}
                onChange={(e) => setFormData({ ...formData, event_type: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Public">Public</option>
                <option value="Private">Private</option>
              </select>
            </div>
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


          

          {/* Repeat Event Section */}
          <div className="border-t border-gray-200 pt-6">
            <div className="flex items-center mb-4">
              <input
                type="checkbox"
                id="repeat_this_event"
                checked={formData.repeat_this_event === 1}
                onChange={(e) => setFormData({ ...formData, repeat_this_event: e.target.checked ? 1 : 0 })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="repeat_this_event" className="ml-2 text-sm font-medium text-gray-700">
                Repeat this Event (Lặp lại sự kiện)
              </label>
            </div>

            {formData.repeat_this_event === 1 && (
              <div className="space-y-4 pl-6 border-l-2 border-blue-200">
                {/* Repeat On */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Repeat On (Lặp lại theo)
                  </label>
                  <select
                    value={formData.repeat_on || ''}
                    onChange={(e) => setFormData({ ...formData, repeat_on: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">-- Chọn chu kỳ --</option>
                    <option value="Daily">Daily (Hàng ngày)</option>
                    <option value="Weekly">Weekly (Hàng tuần)</option>
                    <option value="Monthly">Monthly (Hàng tháng)</option>
                    <option value="Yearly">Yearly (Hàng năm)</option>
                  </select>
                </div>

                {/* Days of Week - Show only when Weekly is selected */}
                {formData.repeat_on === 'Weekly' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Chọn ngày trong tuần
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="monday"
                          checked={formData.monday === 1}
                          onChange={(e) => setFormData({ ...formData, monday: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="monday" className="ml-2 text-sm text-gray-700">
                          Monday (Thứ 2)
                        </label>
                      </div>

                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="tuesday"
                          checked={formData.tuesday === 1}
                          onChange={(e) => setFormData({ ...formData, tuesday: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="tuesday" className="ml-2 text-sm text-gray-700">
                          Tuesday (Thứ 3)
                        </label>
                      </div>

                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="wednesday"
                          checked={formData.wednesday === 1}
                          onChange={(e) => setFormData({ ...formData, wednesday: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="wednesday" className="ml-2 text-sm text-gray-700">
                          Wednesday (Thứ 4)
                        </label>
                      </div>

                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="thursday"
                          checked={formData.thursday === 1}
                          onChange={(e) => setFormData({ ...formData, thursday: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="thursday" className="ml-2 text-sm text-gray-700">
                          Thursday (Thứ 5)
                        </label>
                      </div>

                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="friday"
                          checked={formData.friday === 1}
                          onChange={(e) => setFormData({ ...formData, friday: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="friday" className="ml-2 text-sm text-gray-700">
                          Friday (Thứ 6)
                        </label>
                      </div>

                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="saturday"
                          checked={formData.saturday === 1}
                          onChange={(e) => setFormData({ ...formData, saturday: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="saturday" className="ml-2 text-sm text-gray-700">
                          Saturday (Thứ 7)
                        </label>
                      </div>

                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="sunday"
                          checked={formData.sunday === 1}
                          onChange={(e) => setFormData({ ...formData, sunday: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="sunday" className="ml-2 text-sm text-gray-700">
                          Sunday (Chủ nhật)
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {/* Repeat Till */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Repeat Till (Lặp lại đến)
                  </label>
                  <input
                    type="date"
                    value={formData.repeat_till || ''}
                    onChange={(e) => setFormData({ ...formData, repeat_till: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Leave blank to repeat always (Để trống để lặp lại mãi mãi)
                  </p>
                </div>
              </div>
            )}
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
          {(createError || updateError) && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {createError?.message || updateError?.message || 'Có lỗi xảy ra'}
            </div>
          )}

          {/* Actions */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={creating || updating}
            >
              {creating || updating ? 'Đang lưu...' : (isEditing ? 'Cập nhật' : 'Tạo mới')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
