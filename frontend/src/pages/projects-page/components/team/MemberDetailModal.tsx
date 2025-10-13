import { useEffect, useMemo, useState } from 'react'
import { useFrappeGetDocList } from 'frappe-react-sdk'
import {
  WideDialog,
  WideDialogContent,
  WideDialogHeader,
  WideDialogTitle,
} from "@/components/ui/wide-dialog"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  User,
  Briefcase,
  Clock,
  AlertCircle,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Search,
  Filter,
  ListTodo,
} from "lucide-react"

import type { MemberDetailModalProps, MemberProject, MemberTask } from '@/types/TeamTypes'
import { useTeamData } from '@/hooks/useTeamData'

export function MemberDetailModal({ 
  isOpen, 
  onClose, 
  memberUser, 
  memberName 
}: MemberDetailModalProps) {
  // State for managing expanded projects
  const [expandedProjects, setExpandedProjects] = useState<{ [key: string]: boolean }>({})
  
  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  
  // Use the same team data logic as AdminTaskView
  const { allTransformedTasks, isLoading: teamTasksLoading } = useTeamData({
    team: '' // Empty team to get all users data like AdminTaskView
  })

  // Fetch member info
  const { data: memberInfo } = useFrappeGetDocList(
    'User',
    {
      fields: ['name', 'full_name', 'email', 'user_image', 'phone', 'location'],
      filters: [
        ['name', '=', memberUser]
      ],
      limit: 1
    },
    isOpen ? undefined : null
  )

  // Fetch projects data like AdminTaskView does
  const { data: projectsList } = useFrappeGetDocList(
    'Project',
    {
      fields: ['name', 'project_name', 'status', 'priority', 'percent_complete', 'expected_start_date', 'expected_end_date', 'department', 'team'],
      limit: 0
    }
  )

  // Use useMemo to prevent infinite re-renders
  const memberData = useMemo(() => {
    if (!isOpen || !memberInfo) return null

    const member = memberInfo?.[0] || {}

    // Only use real data - no fallback to sample data
    if (allTransformedTasks && projectsList) {
      try {
        // Filter real tasks assigned to this member
        const memberTasks = allTransformedTasks.filter(task => 
          task.assignee === memberUser
        )

        // Get projects where the member is involved
        const memberProjectNames = [...new Set(memberTasks.map(task => task.project).filter(Boolean))]
        const memberProjects = projectsList.filter(project => 
          memberProjectNames.includes(project.name) || memberProjectNames.includes(project.project_name)
        )

        // Transform to expected format
        const projects: MemberProject[] = memberProjects.map(project => ({
          name: project.name,
          title: project.project_name || project.name,
          status: project.status || 'Open',
          priority: project.priority || 'Medium',
          percent_complete: project.percent_complete || 0,
          expected_start_date: project.expected_start_date,
          expected_end_date: project.expected_end_date,
          department: project.department || ''
        }))

        const tasks: MemberTask[] = memberTasks.map(task => ({
          name: task.id,
          subject: task.title,
          status: task.status,
          priority: task.priority,
          project: task.project,
          progress: task.taskProgress || 0,
          exp_start_date: task.startDate || '',
          exp_end_date: task.dueDate,
          description: task.description
        }))

        const activeProjectsCount = projects.filter(p => p.status !== 'Completed' && p.status !== 'Cancelled').length
        const completedTasksCount = tasks.filter(t => t.status === 'Completed').length
        const totalTasksCount = tasks.length

        return {
          member: {
            user: memberUser,
            full_name: member.full_name || memberName,
            email: member.email,
            image: member.user_image,
          },
          projects,
          tasks,
          activeProjectsCount,
          completedTasksCount,
          totalTasksCount
        }
      } catch (error) {
        console.warn('Error loading real data:', error)
        return null
      }
    }

    // Return null if no data is available
    return null
  }, [isOpen, memberInfo, memberUser, memberName, allTransformedTasks, projectsList])

  // Filtered data based on search and filters
  const filteredData = useMemo(() => {
    if (!memberData) return null;

    // Filter projects based on search term
    const filteredProjects = memberData.projects.filter(project => {
      const matchesSearch = !searchTerm || 
        project.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (project.department || '').toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || (project.status || '').toLowerCase() === statusFilter.toLowerCase();
      const matchesPriority = priorityFilter === 'all' || (project.priority || '').toLowerCase() === priorityFilter.toLowerCase();
      
      return matchesSearch && matchesStatus && matchesPriority;
    });

    // Filter tasks based on search term and projects
    const filteredTasks = memberData.tasks.filter(task => {
      const matchesSearch = !searchTerm || 
        task.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (task.description && task.description.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesStatus = statusFilter === 'all' || (task.status || '').toLowerCase() === statusFilter.toLowerCase();
      const matchesPriority = priorityFilter === 'all' || (task.priority || '').toLowerCase() === priorityFilter.toLowerCase();
      
      // Only include tasks from filtered projects
      const projectIncluded = filteredProjects.some(p => p.name === task.project);
      
      return matchesSearch && matchesStatus && matchesPriority && projectIncluded;
    });

    return {
      ...memberData,
      projects: filteredProjects,
      tasks: filteredTasks
    };
  }, [memberData, searchTerm, statusFilter, priorityFilter]);

  // Reset memberData when modal is closed
  useEffect(() => {
    if (!isOpen) {
      // Reset search and filters when modal closes
      setSearchTerm('');
      setStatusFilter('all');
      setPriorityFilter('all');
      setExpandedProjects({});
    }
  }, [isOpen])

  const isLoading = teamTasksLoading // Use real loading state

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed':
      case 'closed':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'in progress':
      case 'working':
        return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'pending':
      case 'open':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200'
      case 'medium':
        return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  return (
    <WideDialog open={isOpen} onOpenChange={onClose}>
      <WideDialogContent>
        <WideDialogHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <WideDialogTitle className="text-2xl font-bold flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden">
              {memberData?.member.image ? (
                <img
                  src={memberData.member.image}
                  alt={memberData.member.full_name || memberData.member.user}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-6 w-6 text-slate-600" />
              )}
            </div>
            <div className='flex flex-col'>
              {memberData?.member.full_name ||
              memberData?.member.user ||
              "Member Details"}
               <span className='text-sm text-slate-500'>{memberData?.member.email}</span>
            </div>
          </WideDialogTitle>
        </WideDialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-300 border-t-slate-600 mx-auto mb-4"></div>
              <p className="text-lg font-medium text-slate-600">
                Loading member details...
              </p>
            </div>
          </div>
        ) : memberData ? (
          <div className="space-y-6">
            {/* Member Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="h-10 flex justify-center items-center gap-2 p-0">
                <CardContent className="h-full w-full py-2 px-2">
                  <div className="h-full w-full flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="h-4 w-4 text-blue-600" />
                      <span className="text-sm font-medium leading-none">
                        Dự án đang hoạt động
                      </span>
                    </div>
                    <span className="text-lg font-bold text-blue-600 leading-none">
                      {memberData.activeProjectsCount}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="h-10 flex justify-center items-center gap-2 p-0">
                <CardContent className="h-full h-full w-full py-2 px-2">
                  <div className="h-full flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ListTodo className="h-4 w-4 text-yellow-600" />
                      <span className="text-sm font-medium leading-none">
                        Tasks
                      </span>
                    </div>
                    <span className="text-lg font-bold text-yellow-600 leading-none">
                      {memberData.totalTasksCount-memberData.completedTasksCount}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="h-10 flex justify-center items-center gap-2 p-0">
                <CardContent className="h-full h-full w-full py-2 px-2">
                  <div className="h-full flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-purple-600" />
                      <span className="text-sm font-medium leading-none">
                        Total Tasks
                      </span>
                    </div>
                    <span className="text-lg font-bold text-purple-600 leading-none">
                      {memberData.totalTasksCount}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
            
            {/* Search and Filter Section */}
            <div className="bg-slate-50 rounded-lg p-4 space-y-4">
              <div className="flex items-center gap-2 mb-3">
                <Search className="h-5 w-5 text-slate-600" />
                <h4 className="font-medium">Tìm kiếm & Lọc</h4>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Search Input */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Tìm kiếm dự án, task..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                
                {/* Status Filter */}
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả trạng thái</SelectItem>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in progress">In Progress</SelectItem>
                    <SelectItem value="working">Working</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                
                {/* Priority Filter */}
                <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Độ ưu tiên" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả độ ưu tiên</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {/* Filter Summary */}
              {(searchTerm || statusFilter !== 'all' || priorityFilter !== 'all') && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Filter className="h-4 w-4" />
                  <span>
                    Hiển thị {filteredData?.projects.length || 0} dự án, {filteredData?.tasks.length || 0} task
                    {searchTerm && ` | Tìm kiếm: "${searchTerm}"`}
                    {statusFilter !== 'all' && ` | Trạng thái: ${statusFilter}`}
                    {priorityFilter !== 'all' && ` | Độ ưu tiên: ${priorityFilter}`}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('all');
                      setPriorityFilter('all');
                    }}
                    className="h-6 px-2 text-xs"
                  >
                    Xóa bộ lọc
                  </Button>
                </div>
              )}
            </div>
            
            {/* Projects with Tasks Dropdown */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <FolderOpen className="h-5 w-5 text-blue-600" />
                <h3 className="text-lg font-semibold">Dự án & Công việc (tham gia {filteredData?.projects.length || 0} dự án, {filteredData?.tasks.length || 0} công việc)</h3>
              </div> 
              {filteredData && filteredData.projects.length > 0 ? (
                <div className="space-y-4">
                  {filteredData.projects.map((project: MemberProject) => {
                    // Get tasks for this project
                    const projectTasks = filteredData.tasks.filter((task: MemberTask) => task.project === project.name);
                    const isExpanded = expandedProjects[project.name] || false;
                    
                    return (
                      <Card key={project.name} className="overflow-hidden p-0">
                        {/* Project Header - Clickable to expand/collapse */}
                        <CardContent 
                          className="p-3 cursor-pointer hover:bg-slate-50 transition-colors"
                          onClick={() => setExpandedProjects(prev => ({
                            ...prev,
                            [project.name]: !prev[project.name]
                          }))}
                        >
                          <div className="flex items-center justify-between gap-4">
                            {/* Left side - Project info with expand icon */}
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-slate-600 flex-shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-600 flex-shrink-0" />
                              )}
                              <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-base truncate">
                                  {project.title}
                                </h4>
                                <p className="text-xs text-slate-500 truncate">
                                  {project.name} {project.department && `• ${project.department}`}
                                  {projectTasks.length > 0 && ` • ${projectTasks.length} tasks`}
                                </p>
                              </div>
                            </div>
                            
                            {/* Center - Progress */}
                            {project.percent_complete !== undefined && (
                              <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
                                <Progress
                                  value={project.percent_complete}
                                  className="h-2 w-16"
                                />
                                <span className="text-xs text-slate-600 w-8 text-right">
                                  {project.percent_complete}%
                                </span>
                              </div>
                            )}
                            
                            {/* Right side - Badges and dates */}
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {project.status && (
                                <Badge
                                  className={`${getStatusColor(project.status)} text-xs px-2 py-1`}
                                >
                                  {project.status}
                                </Badge>
                              )}
                              {project.priority && (
                                <Badge
                                  className={`${getPriorityColor(project.priority)} text-xs px-2 py-1`}
                                >
                                  {project.priority}
                                </Badge>
                              )}
                              {project.expected_end_date && (
                                <div className="flex items-center gap-1 text-xs text-slate-500">
                                  <Clock className="h-3 w-3" />
                                  <span className="whitespace-nowrap">
                                    {new Date(project.expected_end_date).toLocaleDateString('en-GB')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                        
                        {/* Tasks Dropdown Content */}
                        {isExpanded && projectTasks.length > 0 && (
                          <div className="border-t border-slate-200">
                            <div className="p-2 bg-slate-50">
                              <div className="space-y-2">
                                {projectTasks.map((task: MemberTask) => (
                                  <div key={task.name} className="bg-white rounded-md p-2 border border-slate-200">
                                    <div className="flex items-center justify-between gap-3">
                                      {/* Left - Task info */}
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <h5 className="font-medium text-sm truncate">
                                            {task.subject}
                                          </h5>
                                          <span className="text-xs text-slate-500 flex-shrink-0">
                                            {task.name}
                                          </span>
                                        </div>
                                        {task.description && (
                                          <p className="text-xs text-slate-600 truncate mt-0.5">
                                            {task.description}
                                          </p>
                                        )}
                                      </div>
                                      
                                      {/* Center - Progress */}
                                      {task.progress !== undefined && (
                                        <div className="flex items-center gap-2 flex-shrink-0">
                                          <Progress value={task.progress} className="h-1.5 w-12" />
                                          <span className="text-xs text-slate-600 w-8 text-right">
                                            {task.progress}%
                                          </span>
                                        </div>
                                      )}
                                      
                                      {/* Right - Status, Priority & Dates */}
                                      <div className="flex items-center gap-1.5 flex-shrink-0">
                                        {task.status && (
                                          <Badge className={`${getStatusColor(task.status)} text-xs px-1.5 py-0.5`}>
                                            {task.status}
                                          </Badge>
                                        )}
                                        {task.priority && (
                                          <Badge className={`${getPriorityColor(task.priority)} text-xs px-1.5 py-0.5`}>
                                            {task.priority}
                                          </Badge>
                                        )}
                                        {task.exp_end_date && (
                                          <div className="flex items-center gap-1 text-xs text-slate-500">
                                            <Clock className="h-3 w-3" />
                                            <span className="whitespace-nowrap">
                                              {new Date(task.exp_end_date).toLocaleDateString('en-GB')}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                        
                        {/* Show message when project has no tasks */}
                        {isExpanded && projectTasks.length === 0 && (
                          <div className="border-t border-slate-200 p-4 text-center text-sm text-slate-500">
                            No tasks found for this project
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FolderOpen className="h-12 w-12 text-slate-400 mx-auto mb-3" />
                  <p className="text-slate-600">No projects found</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <AlertCircle className="h-12 w-12 text-slate-400 mx-auto mb-3" />
            <p className="text-slate-600">No data available for this member</p>
            <p className="text-sm text-slate-500 mt-2">
              Member may not have any assigned tasks or projects
            </p>
          </div>
        )}
      </WideDialogContent>
    </WideDialog>
  );
}