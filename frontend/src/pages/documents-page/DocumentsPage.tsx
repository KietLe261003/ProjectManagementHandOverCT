import React, { useState, useMemo } from 'react';
import { 
  FileText, Users, FolderOpen, CheckSquare, 
  User, ChevronDown, ChevronUp, Image, ExternalLink
} from 'lucide-react';
import { useFrappeGetDocList, useFrappeDeleteDoc } from 'frappe-react-sdk';
import { FileAttachments } from '@/components/FileAttachments';
import type { Team } from '@/types/Todo/Team';
import type { Project } from '@/types/Projects/Project';
import type { Phase } from '@/types';
import type { Task } from '@/types';
import { mockProjectDocuments } from '@/data/mockProjectDocuments';
import {
  TemplateProjectTable,
  NavigationBreadcrumb,
  SearchAndFilters,
  SummaryStatistics
} from './components';

interface FileAttachment {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  is_private: number;
  attached_to_doctype: string;
  attached_to_name: string;
  creation: string;
  owner: string;
  modified: string;
}

interface BreadcrumbItem {
  id: string;
  name: string;
  type: 'team' | 'project' | 'phase' | 'task';
}

type ViewType = 'teams' | 'projects' | 'phases' | 'tasks' | 'files' | 'project-detail';

export const DocumentsPage: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewType>('teams');
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  // const [selectedPhase, setSelectedPhase] = useState<string | null>(null);
  // const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [documentStatuses, setDocumentStatuses] = useState<Record<string, string>>({});
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());

  // Helper function to get status colors and styles
  const getStatusStyles = (status: string) => {
    switch (status) {
      case 'approved':
        return { className: 'bg-green-50 text-green-800 border-green-200' };
      case 'pending':
        return { className: 'bg-yellow-50 text-yellow-800 border-yellow-200' };
      case 'draft':
        return { className: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'empty':
        return { className: 'bg-gray-50 text-gray-800 border-gray-200' };
      default:
        return { className: 'bg-gray-50 text-gray-800 border-gray-200' };
    }
  };

  // Data fetching
  const { data: teams } = useFrappeGetDocList<Team>('Team', {
    fields: ['name', 'team', 'department'],
    limit: 0,
  });

  const { data: projects } = useFrappeGetDocList<Project>('Project', {
    fields: ['name', 'project_name', 'owner', 'team', 'project_template'],
    limit: 0,
    filters: selectedTeam ? [['team', '=', selectedTeam]] : undefined,
  });

  const { data: phases, isLoading: phasesLoading } = useFrappeGetDocList<Phase>('project_phase', {
    fields: ['name', 'subject', 'project', 'progress', 'status'],
    limit: 0,
    filters: selectedProject ? [['project', '=', selectedProject]] : undefined,
  });

  const { data: tasks } = useFrappeGetDocList<Task>('Task', {
    fields: ['name', 'subject', 'project', 'parent', 'progress', 'status'],
    limit: 0,
    filters: undefined, // selectedPhase ? [['parent', '=', selectedPhase]] : undefined,
  });

  const { data: fileAttachments, mutate: mutateFileAttachments } = useFrappeGetDocList<FileAttachment>('File', {
    fields: ['name', 'file_name', 'file_url', 'file_size', 'is_private', 'attached_to_doctype', 'attached_to_name', 'creation', 'owner', 'modified'],
    limit: 0,
  });

  const { deleteDoc: deleteFileDoc } = useFrappeDeleteDoc();

  // Helper functions
  const isProjectWithTemplate = useMemo(() => {
    const currentSelectedProject = projects?.find(p => p.name === selectedProject);
    return currentSelectedProject?.project_template ? true : false;
  }, [projects, selectedProject]);

  // Get phase files for non-template projects
  const getPhaseFiles = (phase: Phase) => {
    if (!fileAttachments) return [];
    return fileAttachments.filter(file => 
      (file.attached_to_doctype === 'project_phase' || file.attached_to_doctype === 'Project Phase') && 
      file.attached_to_name === phase.name
    );
  };

  // Navigation functions
  const navigateToProjects = (teamName: string, teamDisplayName: string) => {
    setSelectedTeam(teamName);
    setCurrentView('projects');
    setBreadcrumbs([
      { id: teamName, name: teamDisplayName, type: 'team' }
    ]);
  };

  const navigateToProjectDetail = (projectName: string, projectDisplayName: string) => {
    setSelectedProject(projectName);
    setCurrentView('project-detail');
    setBreadcrumbs(prev => [...prev, { id: projectName, name: projectDisplayName, type: 'project' }]);
  };

  const goBack = () => {
    if (breadcrumbs.length === 0) return;
    
    const newBreadcrumbs = [...breadcrumbs];
    newBreadcrumbs.pop();
    setBreadcrumbs(newBreadcrumbs);
    
    if (newBreadcrumbs.length === 0) {
      setCurrentView('teams');
      setSelectedTeam(null);
      setSelectedProject(null);
    } else if (newBreadcrumbs.length === 1) {
      setCurrentView('projects');
      setSelectedProject(null);
    }
  };

  // File helper functions
  const getFileIcon = (file: FileAttachment) => {
    const extension = file.file_name?.split('.').pop()?.toLowerCase();
    
    // Kiểm tra nếu là link
    if (isLinkAttachment(file)) {
      return <ExternalLink className="h-5 w-5 text-blue-500" />;
    }

    // Kiểm tra nếu là file ảnh
    const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'];
    if (extension && imageExtensions.includes(extension)) {
      return <Image className="h-5 w-5 text-purple-500" />;
    }

    // Các loại file khác
    switch (extension) {
      case 'pdf':
        return <FileText className="h-5 w-5 text-red-500" />;
      case 'doc':
      case 'docx':
        return <FileText className="h-5 w-5 text-blue-600" />;
      case 'xls':
      case 'xlsx':
        return <FileText className="h-5 w-5 text-green-600" />;
      case 'ppt':
      case 'pptx':
        return <FileText className="h-5 w-5 text-orange-600" />;
      case 'txt':
        return <FileText className="h-5 w-5 text-gray-600" />;
      case 'zip':
      case 'rar':
      case '7z':
        return <FileText className="h-5 w-5 text-yellow-600" />;
      default:
        return <FileText className="h-5 w-5 text-gray-500" />;
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const isLinkAttachment = (file: FileAttachment) => {
    // Link sẽ có URL bắt đầu bằng http:// hoặc https://
    return file.file_url && (
      file.file_url.startsWith('http://') || 
      file.file_url.startsWith('https://') ||
      file.file_url.startsWith('www.')
    );
  };

  // Document management functions
  const updateDocumentStatus = (docId: string, status: string) => {
    setDocumentStatuses(prev => ({
      ...prev,
      [docId]: status
    }));
  };

  const deleteDocument = (docId: string) => {
    // Implement delete logic
    console.log('Delete document:', docId);
  };

  const handleDeleteFile = async (file: FileAttachment) => {
    try {
      await deleteFileDoc('File', file.name);
      // Refresh only the file attachments data instead of reloading the page
      await mutateFileAttachments();
    } catch (error) {
      console.error('Error deleting file:', error);
      alert('Có lỗi xảy ra khi xóa file. Vui lòng thử lại.');
    }
  };

  // Statistics calculations
  const teamFileStats = useMemo(() => {
    if (!teams || !fileAttachments) return {};
    
    const stats: Record<string, number> = {};
    teams.forEach(team => {
      const teamProjects = projects?.filter(p => p.team === team.name) || [];
      let totalFiles = 0;
      
      teamProjects.forEach(project => {
        if (project.project_template) {
          totalFiles += 45; // Add mock document count for template projects
        } else {
          // Non-template project - count real files
          const projectFiles = fileAttachments.filter(file => 
            file.attached_to_doctype === 'Project' && file.attached_to_name === project.name
          );
          totalFiles += projectFiles.length;
        }
      });
      
      stats[team.name] = totalFiles;
    });
    
    return stats;
  }, [teams, projects, fileAttachments]);

  // Get phase document stats for template projects
  const getPhaseDocumentStats = (phase: Phase) => {
    if (isProjectWithTemplate) {
      // Template project - use mock document count
      const totalFiles = 15; // Mock count per phase
      const completedFiles = Math.floor(Math.random() * totalFiles);
      return { totalFiles, completedFiles };
    } else {
      // Non-template project - count real files
      const phaseFiles = getPhaseFiles(phase);
      return { totalFiles: phaseFiles.length, completedFiles: phaseFiles.length };
    }
  };

  // Color scheme for phases
  const colorSchemes = [
    {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      textColor: 'text-blue-900',
      iconColor: 'text-blue-600',
      progressBg: 'bg-blue-100',
      progressFill: 'bg-blue-500',
      uploadBg: 'bg-blue-600',
      uploadHover: 'hover:bg-blue-700'
    },
    {
      bg: 'bg-green-50',
      border: 'border-green-200',
      textColor: 'text-green-900',
      iconColor: 'text-green-600',
      progressBg: 'bg-green-100',
      progressFill: 'bg-green-500',
      uploadBg: 'bg-green-600',
      uploadHover: 'hover:bg-green-700'
    },
    {
      bg: 'bg-purple-50',
      border: 'border-purple-200',
      textColor: 'text-purple-900',
      iconColor: 'text-purple-600',
      progressBg: 'bg-purple-100',
      progressFill: 'bg-purple-500',
      uploadBg: 'bg-purple-600',
      uploadHover: 'hover:bg-purple-700'
    },
    {
      bg: 'bg-orange-50',
      border: 'border-orange-200',
      textColor: 'text-orange-900',
      iconColor: 'text-orange-600',
      progressBg: 'bg-orange-100',
      progressFill: 'bg-orange-500',
      uploadBg: 'bg-orange-600',
      uploadHover: 'hover:bg-orange-700'
    }
  ];

  // Mock documents for template projects
  const phaseDocuments = mockProjectDocuments;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="p-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Quản lý Tài liệu</h1>
          <p className="text-gray-600 mt-2">Quản lý và theo dõi tài liệu theo team và dự án</p>
        </div>
      </div>

      {/* Breadcrumb Navigation */}
      {breadcrumbs.length > 0 && (
        <NavigationBreadcrumb
          items={[
            { label: 'Teams', onClick: () => { setCurrentView('teams'); setBreadcrumbs([]); setSelectedTeam(null); setSelectedProject(null); } },
            ...breadcrumbs.map(item => ({ label: item.name }))
          ]}
          onBack={goBack}
        />
      )}

      {/* Search */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <SearchAndFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          placeholder={
            currentView === 'teams' ? 'Tìm kiếm team...' :
            currentView === 'projects' ? 'Tìm kiếm dự án...' :
            currentView === 'project-detail' ? 'Tìm kiếm tài liệu...' :
            'Tìm kiếm...'
          }
          showUploadButton={currentView === 'project-detail'}
          onUpload={() => {/* Implement upload logic */}}
        />
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {/* Teams View */}
        {currentView === 'teams' && (
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Danh sách Team</h2>
            
            {teams && teams.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {teams
                  .filter(team => 
                    !searchTerm || (team.team || team.name).toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((team) => {
                    const projectCount = projects?.filter(p => p.team === team.name).length || 0;
                    const fileCount = teamFileStats[team.name] || 0;
                    
                    return (
                      <div 
                        key={team.name}
                        onClick={() => navigateToProjects(team.name, team.team || team.name)}
                        className="bg-gradient-to-br from-blue-50 to-indigo-100 border border-blue-200 rounded-lg p-6 cursor-pointer hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex-1">
                            <h3 className="text-lg font-semibold text-blue-900 mb-1">{team.team || team.name}</h3>
                          </div>
                          <Users className="h-6 w-6 text-blue-600 opacity-70" />
                        </div>
                        
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-1">
                              <FolderOpen className="h-4 w-4 text-blue-500" />
                              <span className="text-blue-700">{projectCount} dự án</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <FileText className="h-4 w-4 text-blue-500" />
                              <span className="text-blue-700">{fileCount.toLocaleString('vi-VN')} file</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="text-center py-12">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Không có team nào</h3>
                <p className="text-gray-500">Hãy tạo team đầu tiên để bắt đầu quản lý tài liệu</p>
              </div>
            )}
          </div>
        )}

        {/* Projects View */}
        {currentView === 'projects' && (
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">
              Dự án của team {breadcrumbs[0]?.name}
            </h2>
            
            {projects && projects.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {projects
                  .filter(project => 
                    !searchTerm || project.project_name.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((project) => (
                    <div 
                      key={project.name}
                      onClick={() => navigateToProjectDetail(project.name, project.project_name)}
                      className="bg-gradient-to-br from-green-50 to-emerald-100 border border-green-200 rounded-lg p-6 cursor-pointer hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold text-green-900 mb-1">{project.project_name}</h3>
                          <p className="text-sm text-green-700 mb-2">
                            {project.project_template ? 'SCP' : 'Công việc'}
                          </p>
                        </div>
                        <FolderOpen className="h-6 w-6 text-green-600 opacity-70" />
                      </div>
                      
                      <div className="flex items-center gap-2 text-sm text-green-700">
                        <User className="h-4 w-4" />
                        <span>{project.owner}</span>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <FolderOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Không có dự án nào</h3>
                <p className="text-gray-500">Team này chưa có dự án nào</p>
              </div>
            )}
          </div>
        )}

        {/* Project Detail View */}
        {currentView === 'project-detail' && (
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">
              Tài liệu dự án: {breadcrumbs[1]?.name}
            </h2>

            {phases && phases.length > 0 ? (
              <div className="space-y-4">
                {phases
                  .filter(phase =>
                    !searchTerm || phase.subject?.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((phase, index) => {
                    const colorScheme = colorSchemes[index % colorSchemes.length];
                    const phaseKey = `${phase.name}-${index}`;
                    // const { totalFiles, completedFiles } = getPhaseDocumentStats(phase);
                    getPhaseDocumentStats(phase); // Just call to avoid unused variable warning
                    const phaseFiles = getPhaseFiles(phase);

                    return (
                      <div key={phase.name} className="border border-gray-200 rounded-lg overflow-hidden">
                        <button
                          onClick={() => {
                            const newExpanded = new Set(expandedStages);
                            if (newExpanded.has(phaseKey)) {
                              newExpanded.delete(phaseKey);
                            } else {
                              newExpanded.add(phaseKey);
                            }
                            setExpandedStages(newExpanded);
                          }}
                          className={`w-full px-6 py-4 ${colorScheme.bg} ${colorScheme.border} border-b flex items-center justify-between hover:${colorScheme.bg.replace('50', '100')} transition-colors`}
                        >
                          <div className="flex items-center gap-4">
                            <div className={`${colorScheme.iconColor} opacity-70`}>
                              <CheckSquare className="h-5 w-5" />
                            </div>
                            <div className="text-left">
                              <h3 className={`font-bold text-lg ${colorScheme.textColor}`}>{phase.subject}</h3>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-3">
                             <span className={`text-lg font-bold ${colorScheme.textColor}`}>
                              {phase.progress}% hoàn thành
                            </span>
                            {expandedStages.has(phaseKey) ? (
                              <ChevronUp className={`h-5 w-5 ${colorScheme.iconColor}`} />
                            ) : (
                              <ChevronDown className={`h-5 w-5 ${colorScheme.iconColor}`} />
                            )}
                          </div>
                        </button>
                        
                        {expandedStages.has(phaseKey) && (
                          <div className="border-t border-gray-200">
                            {/* Conditional rendering based on project template */}
                            {isProjectWithTemplate ? (
                              // Template project - show full table with mock documents
                              <TemplateProjectTable
                                phaseDocuments={phaseDocuments}
                                searchTerm={searchTerm}
                                documentStatuses={documentStatuses}
                                colorScheme={colorScheme}
                                getStatusStyles={getStatusStyles}
                                updateDocumentStatus={updateDocumentStatus}
                                deleteDocument={deleteDocument}
                              />
                            ) : (
                              // Non-template project - use FileAttachments component
                              <FileAttachments
                                doctype="project_phase"
                                docname={phase.name}
                                title={`Phase Files (${phaseFiles.length})`}
                                allowUpload={true}
                                allowDelete={true}
                                className="border-0 p-0 bg-transparent"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="text-center py-12">
                <CheckSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Không có phase nào</h3>
                <p className="text-gray-500">Dự án này chưa có phase nào được tạo</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Summary Statistics */}
      {currentView === 'teams' && (
        <SummaryStatistics
          totalFiles={teams ? Object.values(teamFileStats).reduce((sum, count) => sum + count, 0) : 0}
          approvedFiles={teams?.length || 0}
          pendingFiles={projects?.length || 0}
          draftFiles={tasks?.length || 0}
          emptyFiles={0}
        />
      )}
    </div>
  );
};
