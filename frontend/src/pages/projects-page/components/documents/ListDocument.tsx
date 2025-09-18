import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Search,
  Folder,
  CheckSquare,
} from 'lucide-react';
import PhaseDocuments from './PhaseDocuments';
import TaskDocuments from './TaskDocuments';

interface ListDocumentProps {
  projectName: string;
}

type DocumentTab = 'phases' | 'tasks' ;

const ListDocument: React.FC<ListDocumentProps> = ({ projectName }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<DocumentTab>('phases');

  const tabs = [
    { id: 'phases' as DocumentTab, label: 'Phase Documents', icon: Folder, color: 'text-orange-600' },
    { id: 'tasks' as DocumentTab, label: 'Task Documents', icon: CheckSquare, color: 'text-green-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Project Documents</h2>
          <p className="text-gray-600 mt-1">
            Manage all documents related to this project - phases, tasks, and subtasks
          </p>
        </div>
      </div>

      {/* Search and Filter Section */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            type="text"
            placeholder="Search documents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        
        {/* Tab Navigation as Filters */}
        <div className="flex space-x-2">
          {tabs.map((tab) => {
            const IconComponent = tab.icon;
            return (
              <Button
                key={tab.id}
                variant={activeTab === tab.id ? "default" : "outline"}
                onClick={() => setActiveTab(tab.id)}
                className="flex items-center gap-2"
              >
                <IconComponent className={`h-4 w-4 ${tab.color}`} />
                {tab.label}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Documents Content */}
      <div className="min-h-[400px]">
        {activeTab === 'phases' && (
          <PhaseDocuments projectName={projectName} searchTerm={searchTerm} />
        )}
        {activeTab === 'tasks' && (
          <TaskDocuments projectName={projectName} searchTerm={searchTerm} />
        )}
      </div>
    </div>
  );
};

export default ListDocument;