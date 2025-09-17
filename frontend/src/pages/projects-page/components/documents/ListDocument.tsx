import React, { useState, useMemo } from 'react';
import { useFrappeGetDocList } from 'frappe-react-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  FileText, 
  Download, 
  Search, 
  Calendar,
  User,
  Folder,
  FolderOpen
} from 'lucide-react';
import { formatDistance } from 'date-fns';

interface ListDocumentProps {
  projectName: string;
}

interface ProjectDocument {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  attached_to_doctype: string;
  attached_to_name: string;
  attached_to_field?: string;
  creation: string;
  owner: string;
  is_private: number;
}

interface Phase {
  name: string;
  subject: string;
  project: string;
}

const ListDocument: React.FC<ListDocumentProps> = ({ projectName }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDocType, setSelectedDocType] = useState<string>('all');
  const [expandedPhases, setExpandedPhases] = useState<{ [key: string]: boolean }>({});

  // Fetch project documents
  const { data: projectDocs, isLoading: loadingProjectDocs, error: projectDocsError } = useFrappeGetDocList<ProjectDocument>('File', {
    fields: ['name', 'file_name', 'file_url', 'file_size', 'attached_to_doctype', 'attached_to_name', 'attached_to_field', 'creation', 'owner', 'is_private'],
    filters: [
      ['attached_to_doctype', '=', 'Project'],
      ['attached_to_name', '=', projectName]
    ],
    limit: 0
  });

  // Fetch project phases to get phase documents
  const { data: phases } = useFrappeGetDocList<Phase>('Project Phase', {
    fields: ['name', 'subject', 'project'],
    filters: [['project', '=', projectName]],
    limit: 0
  });

  // Fetch phase documents
  const phaseNames = phases?.map(phase => phase.name) || [];
  const { data: phaseDocs, isLoading: loadingPhaseDocs } = useFrappeGetDocList<ProjectDocument>('File', {
    fields: ['name', 'file_name', 'file_url', 'file_size', 'attached_to_doctype', 'attached_to_name', 'attached_to_field', 'creation', 'owner', 'is_private'],
    filters: [
      ['attached_to_doctype', '=', 'Project Phase'],
      ['attached_to_name', 'in', phaseNames.length > 0 ? phaseNames : ['__no_phases__']]
    ],
    limit: 0
  }, {
    revalidateOnFocus: phaseNames.length > 0,
    revalidateOnReconnect: phaseNames.length > 0
  });

  // Filter and organize documents
  const filteredProjectDocs = useMemo(() => {
    if (!projectDocs) return [];
    
    return projectDocs.filter(doc => {
      const matchesSearch = doc.file_name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = selectedDocType === 'all' || selectedDocType === 'project';
      return matchesSearch && matchesType;
    });
  }, [projectDocs, searchTerm, selectedDocType]);

  const filteredPhaseDocs = useMemo(() => {
    if (!phaseDocs || !phases) return {};
    
    const phaseDocsMap: { [phaseId: string]: ProjectDocument[] } = {};
    
    phases.forEach(phase => {
      const docs = phaseDocs.filter(doc => {
        const matchesPhase = doc.attached_to_name === phase.name;
        const matchesSearch = doc.file_name.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = selectedDocType === 'all' || selectedDocType === 'phase';
        return matchesPhase && matchesSearch && matchesType;
      });
      
      if (docs.length > 0) {
        phaseDocsMap[phase.name] = docs;
      }
    });
    
    return phaseDocsMap;
  }, [phaseDocs, phases, searchTerm, selectedDocType]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'pdf':
        return '📄';
      case 'doc':
      case 'docx':
        return '📝';
      case 'xls':
      case 'xlsx':
        return '📊';
      case 'ppt':
      case 'pptx':
        return '📋';
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
        return '🖼️';
      default:
        return '📎';
    }
  };

  const togglePhaseExpansion = (phaseId: string) => {
    setExpandedPhases(prev => ({
      ...prev,
      [phaseId]: !prev[phaseId]
    }));
  };

  const handleDownload = (fileUrl: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const isLoading = loadingProjectDocs || loadingPhaseDocs;

  if (projectDocsError) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600">Error loading documents: {projectDocsError.message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Project Documents</h2>
          <p className="text-gray-600 mt-1">
            Manage all documents related to this project and its phases
          </p>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search documents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <Button
            variant={selectedDocType === 'all' ? 'default' : 'outline'}
            onClick={() => setSelectedDocType('all')}
            size="sm"
          >
            All
          </Button>
          <Button
            variant={selectedDocType === 'project' ? 'default' : 'outline'}
            onClick={() => setSelectedDocType('project')}
            size="sm"
          >
            Project
          </Button>
          <Button
            variant={selectedDocType === 'phase' ? 'default' : 'outline'}
            onClick={() => setSelectedDocType('phase')}
            size="sm"
          >
            Phase
          </Button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600 mt-2">Loading documents...</p>
        </div>
      )}

      {/* Content */}
      {!isLoading && (
        <div className="space-y-6">
          {/* Project Documents */}
          {(selectedDocType === 'all' || selectedDocType === 'project') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Folder className="h-5 w-5 text-blue-600" />
                  Project Documents ({filteredProjectDocs.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {filteredProjectDocs.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">No project documents found</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredProjectDocs.map((doc) => (
                      <div
                        key={doc.name}
                        className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl">{getFileIcon(doc.file_name)}</span>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate" title={doc.file_name}>
                                {doc.file_name}
                              </p>
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-2 text-xs text-gray-500">
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            <span>{doc.owner}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            <span>{formatDistance(new Date(doc.creation), new Date(), { addSuffix: true })}</span>
                          </div>
                          <div>
                            <Badge variant="secondary">{formatFileSize(doc.file_size)}</Badge>
                            {doc.is_private === 1 && (
                              <Badge variant="outline" className="ml-1">Private</Badge>
                            )}
                          </div>
                        </div>

                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full mt-3"
                          onClick={() => handleDownload(doc.file_url, doc.file_name)}
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Phase Documents */}
          {(selectedDocType === 'all' || selectedDocType === 'phase') && phases && (
            <div className="space-y-4">
              {phases.map((phase) => {
                const phaseDocs = filteredPhaseDocs[phase.name] || [];
                const isExpanded = expandedPhases[phase.name];
                
                return (
                  <Card key={phase.name}>
                    <CardHeader 
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => togglePhaseExpansion(phase.name)}
                    >
                      <CardTitle className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {isExpanded ? (
                            <FolderOpen className="h-5 w-5 text-orange-600" />
                          ) : (
                            <Folder className="h-5 w-5 text-orange-600" />
                          )}
                          <span>Phase: {phase.subject}</span>
                          <Badge variant="outline">({phaseDocs.length} docs)</Badge>
                        </div>
                        <Button variant="ghost" size="sm">
                          {isExpanded ? 'Collapse' : 'Expand'}
                        </Button>
                      </CardTitle>
                    </CardHeader>
                    
                    {isExpanded && (
                      <CardContent>
                        {phaseDocs.length === 0 ? (
                          <p className="text-gray-500 text-center py-4">No documents found for this phase</p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {phaseDocs.map((doc) => (
                              <div
                                key={doc.name}
                                className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                              >
                                <div className="flex items-start justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-2xl">{getFileIcon(doc.file_name)}</span>
                                    <div className="flex-1 min-w-0">
                                      <p className="font-medium text-sm truncate" title={doc.file_name}>
                                        {doc.file_name}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="space-y-2 text-xs text-gray-500">
                                  <div className="flex items-center gap-1">
                                    <User className="h-3 w-3" />
                                    <span>{doc.owner}</span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    <span>{formatDistance(new Date(doc.creation), new Date(), { addSuffix: true })}</span>
                                  </div>
                                  <div>
                                    <Badge variant="secondary">{formatFileSize(doc.file_size)}</Badge>
                                    {doc.is_private === 1 && (
                                      <Badge variant="outline" className="ml-1">Private</Badge>
                                    )}
                                  </div>
                                </div>

                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="w-full mt-3"
                                  onClick={() => handleDownload(doc.file_url, doc.file_name)}
                                >
                                  <Download className="h-4 w-4 mr-1" />
                                  Download
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {/* Empty State */}
          {!isLoading && 
           filteredProjectDocs.length === 0 && 
           Object.keys(filteredPhaseDocs).length === 0 && (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No documents found</h3>
              <p className="text-gray-500">
                {searchTerm 
                  ? `No documents match your search "${searchTerm}"` 
                  : "No documents have been uploaded to this project yet"
                }
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ListDocument;