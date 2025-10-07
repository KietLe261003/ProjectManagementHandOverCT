import { useFrappePostCall } from 'frappe-react-sdk';

export class ProjectCascadeDeleteService {
  static useProjectCascadeDelete() {
    const { call: deleteCall } = useFrappePostCall('frappe.client.delete');
    const { call: getListCall } = useFrappePostCall('frappe.client.get_list');

    const deleteProjectCascade = async (projectName: string) => {
      try {        
        // Validate project exists first
        try {
          const projectResponse = await getListCall({
            doctype: 'Project',
            fields: ['name'],
            filters: [['name', '=', projectName]],
            limit_page_length: 1
          });
          
          if (!projectResponse?.message || projectResponse.message.length === 0) {
            throw new Error(`Project ${projectName} not found`);
          }
        } catch (validationError) {
          console.error('Project validation failed:', validationError);
          throw new Error(`Project validation failed: ${validationError instanceof Error ? validationError.message : 'Unknown validation error'}`);
        }
        
        let deletedSubtasks = 0;
        let deletedTasks = 0;
        let deletedPhases = 0;
        
        // Step 1: Get all tasks for this project
        let tasks = [];
        try {
          const tasksResponse = await getListCall({
            doctype: 'Task',
            fields: ['name'],
            filters: [['project', '=', projectName]],
            limit_page_length: 1000 // Get all tasks
          });
          
          tasks = tasksResponse?.message || [];
        } catch (taskFetchError) {
          console.error('Error fetching tasks:', taskFetchError);
          // Continue with deletion even if we can't fetch tasks - they might not exist
        }

        // Step 2: For each task, delete all its subtasks
        if (tasks.length > 0) {
          for (const task of tasks) {            
            try {
              const subtasksResponse = await getListCall({
                doctype: 'SubTask',
                fields: ['name'],
                filters: [['task', '=', task.name]],
                limit_page_length: 1000
              });
              
              const subtasks = subtasksResponse?.message || [];
             
              // Delete all subtasks for this task
              for (const subtask of subtasks) {
                try {
                  await deleteCall({
                    doctype: 'SubTask',
                    name: subtask.name
                  });
                  deletedSubtasks++;
                  
                  // Small delay to prevent overwhelming the server
                  await new Promise(resolve => setTimeout(resolve, 100));
                } catch (error) {
                  console.error(`Error deleting subtask ${subtask.name}:`, error);
                  // Continue with other subtasks even if one fails
                }
              }
            } catch (subtaskFetchError) {
              console.error(`Error fetching subtasks for task ${task.name}:`, subtaskFetchError);
              // Continue with other tasks even if subtask fetch fails
            }
          }
          
          // Wait a bit before proceeding to task deletion
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        // Step 3: Delete all tasks
        if (tasks.length > 0) {
          for (const task of tasks) {
            try {
              await deleteCall({
                doctype: 'Task',
                name: task.name
              });
              deletedTasks++;              
              // Small delay to prevent overwhelming the server
              await new Promise(resolve => setTimeout(resolve, 100));
            } catch (error) {
              console.error(`Error deleting task ${task.name}:`, error);
              // Continue with other tasks even if one fails
            }
          }
          
          // Wait a bit before proceeding to phase deletion
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        // Step 4: Get and delete all phases
        let phases = [];
        try {
          const phasesResponse = await getListCall({
            doctype: 'project_phase',
            fields: ['name'],
            filters: [['project', '=', projectName]],
            limit_page_length: 1000
          });
          
          phases = phasesResponse?.message || [];
        } catch (phaseFetchError) {
          console.error('Error fetching phases:', phaseFetchError);
          // Continue with deletion even if we can't fetch phases
        }
        
        for (const phase of phases) {
          try {
            await deleteCall({
              doctype: 'project_phase',
              name: phase.name
            });
            deletedPhases++;            
            // Small delay to prevent overwhelming the server
            await new Promise(resolve => setTimeout(resolve, 100));
          } catch (error) {
            console.error(`Error deleting phase ${phase.name}:`, error);
            // Continue with other phases even if one fails
          }
        }
        
        if (phases.length > 0) {
          // Wait a bit before proceeding to other deletions
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        // Step 5: Delete ToDo assignments related to the project
        try {
          const todosResponse = await getListCall({
            doctype: 'ToDo',
            fields: ['name'],
            filters: [
              ['reference_type', 'in', ['Project', 'Task', 'SubTask']],
              ['reference_name', 'like', `%${projectName}%`]
            ],
            limit_page_length: 1000
          });
          
          const todos = todosResponse?.message || [];          
          for (const todo of todos) {
            try {
              await deleteCall({
                doctype: 'ToDo',
                name: todo.name
              });
            } catch (error) {
              console.error(`Error deleting ToDo ${todo.name}:`, error);
            }
          }
        } catch (error) {
          console.error('Error fetching/deleting ToDo assignments:', error);
        }

        // Step 6: Delete project users (team members)
        try {
          const projectUsersResponse = await getListCall({
            doctype: 'Project User',
            fields: ['name'],
            filters: [['parent', '=', projectName]],
            limit_page_length: 1000
          });
          
          const projectUsers = projectUsersResponse?.message || [];          
          for (const projectUser of projectUsers) {
            try {
              await deleteCall({
                doctype: 'Project User',
                name: projectUser.name
              });
            } catch (error) {
              console.error(`Error deleting Project User ${projectUser.name}:`, error);
            }
          }
        } catch (error) {
          console.error('Error fetching/deleting project users:', error);
        }

        // Step 6.5: Delete status_File records first (they might be linked to Files)
        try {
          const statusFileResponse = await getListCall({
            doctype: 'status_File',
            fields: ['name'],
            filters: [['parent', '=', projectName]],
            limit_page_length: 1000
          });
          
          const statusFiles = statusFileResponse?.message || [];
          for (const statusFile of statusFiles) {
            try {
              await deleteCall({
                doctype: 'status_File',
                name: statusFile.name
              });
              await new Promise(resolve => setTimeout(resolve, 100));
            } catch (error) {
              console.error(`Error deleting status_File ${statusFile.name}:`, error);
            }
          }
        } catch (error) {
          console.error('Error fetching/deleting status_File records:', error);
        }

        // Step 6.6: Delete Files attached to project, tasks, and subtasks
        try {
          // Get all tasks and subtasks first to find their attached files
          const allTasks = tasks || [];
          let allSubtasks: any[] = [];
          
          for (const task of allTasks) {
            try {
              const subtasksResponse = await getListCall({
                doctype: 'SubTask',
                fields: ['name'],
                filters: [['task', '=', task.name]],
                limit_page_length: 1000
              });
              allSubtasks = [...allSubtasks, ...(subtasksResponse?.message || [])];
            } catch (error) {
              console.error(`Error fetching subtasks for task ${task.name}:`, error);
            }
          }

          // Collect all potential file references
          const fileReferences = [
            { doctype: 'Project', name: projectName },
            ...allTasks.map((task: any) => ({ doctype: 'Task', name: task.name })),
            ...allSubtasks.map((subtask: any) => ({ doctype: 'SubTask', name: subtask.name }))
          ];

          // Delete files for each reference
          for (const ref of fileReferences) {
            try {
              const filesResponse = await getListCall({
                doctype: 'File',
                fields: ['name'],
                filters: [
                  ['attached_to_doctype', '=', ref.doctype],
                  ['attached_to_name', '=', ref.name]
                ],
                limit_page_length: 1000
              });
              
              const files = filesResponse?.message || [];
              for (const file of files) {
                try {
                  await deleteCall({
                    doctype: 'File',
                    name: file.name
                  });
                  await new Promise(resolve => setTimeout(resolve, 100));
                } catch (error) {
                  console.error(`Error deleting File ${file.name}:`, error);
                }
              }
            } catch (error) {
              console.error(`Error fetching files for ${ref.doctype} ${ref.name}:`, error);
            }
          }
        } catch (error) {
          console.error('Error handling file deletions:', error);
        }

        // Step 6.7: Comprehensive dependency check and cleanup
        
        // Check for any remaining dependencies that might prevent project deletion
        const dependencyChecks = [
          { doctype: 'Task', filter: [['project', '=', projectName]] },
          { doctype: 'SubTask', filter: [['project', '=', projectName]] },
          { doctype: 'project_phase', filter: [['project', '=', projectName]] },
          { doctype: 'Project User', filter: [['parent', '=', projectName]] },
          { doctype: 'ToDo', filter: [['reference_type', '=', 'Project'], ['reference_name', '=', projectName]] },
          { doctype: 'ToDo', filter: [['reference_type', '=', 'Task'], ['reference_name', 'like', `%${projectName}%`]] },
          { doctype: 'status_File', filter: [['parent', '=', projectName]] },
          // Add more potential dependencies
          { doctype: 'Communication', filter: [['reference_doctype', '=', 'Project'], ['reference_name', '=', projectName]] },
          { doctype: 'File', filter: [['attached_to_doctype', '=', 'Project'], ['attached_to_name', '=', projectName]] },
          { doctype: 'Comment', filter: [['reference_doctype', '=', 'Project'], ['reference_name', '=', projectName]] },
          { doctype: 'Activity Log', filter: [['reference_doctype', '=', 'Project'], ['reference_name', '=', projectName]] },
          { doctype: 'Version', filter: [['ref_doctype', '=', 'Project'], ['docname', '=', projectName]] },
        ];
        
        for (const check of dependencyChecks) {
          try {
            const remainingResponse = await getListCall({
              doctype: check.doctype,
              fields: ['name'],
              filters: check.filter,
              limit_page_length: 1000
            });
            
            const remainingItems = remainingResponse?.message || [];
            if (remainingItems.length > 0) {
              for (const item of remainingItems) {
                try {
                  await deleteCall({
                    doctype: check.doctype,
                    name: item.name
                  });
                  // Small delay between deletions
                  await new Promise(resolve => setTimeout(resolve, 100));
                } catch (deleteError) {
                  console.error(`Error deleting remaining ${check.doctype} ${item.name}:`, deleteError);
                  // Continue with other items
                }
              }
            } else {
            }
          } catch (checkError) {
            console.error(`Error checking ${check.doctype} dependencies:`, checkError);
            // Continue with other checks
          }
        }
        
        // Wait a bit after comprehensive cleanup
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Step 7: Finally, delete the project itself
        
        // Wait a bit before deleting the project to ensure all related items are fully deleted
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Try to delete the project with retries
        let projectDeleteAttempts = 0;
        const maxProjectDeleteAttempts = 3;
        
        while (projectDeleteAttempts < maxProjectDeleteAttempts) {
          try {
            projectDeleteAttempts++;
            
            await deleteCall({
              doctype: 'Project',
              name: projectName
            });
            
            // Verify the project was actually deleted
            try {
              const verifyResponse = await getListCall({
                doctype: 'Project',
                fields: ['name'],
                filters: [['name', '=', projectName]],
                limit_page_length: 1
              });
              
              if (verifyResponse?.message && verifyResponse.message.length > 0) {
                // Project still exists, this attempt failed
                throw new Error('Project still exists after deletion attempt');
              } else {
              }
            } catch (verifyError: any) {
              if (verifyError.message === 'Project still exists after deletion attempt') {
                throw verifyError; // Re-throw our custom error
              }
              // If verification fails due to project not found, that's actually good
            }
            break; // Success, exit the retry loop
            
          } catch (projectDeleteError: any) {
            console.error(`Error deleting project ${projectName} (attempt ${projectDeleteAttempts}):`, projectDeleteError);
            
            // If this is not the last attempt, wait and try again
            if (projectDeleteAttempts < maxProjectDeleteAttempts) {
              await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds before retry
                            
              // Check for any remaining dependencies that might have been missed
              const retryDependencyChecks = [
                { doctype: 'Project User', filter: [['parent', '=', projectName]] },
                { doctype: 'status_File', filter: [['parent', '=', projectName]] },
                { doctype: 'File', filter: [['attached_to_doctype', '=', 'Project'], ['attached_to_name', '=', projectName]] },
                { doctype: 'ToDo', filter: [['reference_type', '=', 'Project'], ['reference_name', '=', projectName]] },
                { doctype: 'Communication', filter: [['reference_doctype', '=', 'Project'], ['reference_name', '=', projectName]] },
                { doctype: 'Comment', filter: [['reference_doctype', '=', 'Project'], ['reference_name', '=', projectName]] },
                { doctype: 'Activity Log', filter: [['reference_doctype', '=', 'Project'], ['reference_name', '=', projectName]] },
                { doctype: 'Version', filter: [['ref_doctype', '=', 'Project'], ['docname', '=', projectName]] },
              ];

              for (const check of retryDependencyChecks) {
                try {
                  const remainingResponse = await getListCall({
                    doctype: check.doctype,
                    fields: ['name'],
                    filters: check.filter,
                    limit_page_length: 1000
                  });
                  
                  const remainingItems = remainingResponse?.message || [];
                  if (remainingItems.length > 0) {
                    console.log(`Found ${remainingItems.length} remaining ${check.doctype} items, deleting...`);
                    for (const item of remainingItems) {
                      try {
                        await deleteCall({
                          doctype: check.doctype,
                          name: item.name
                        });
                        await new Promise(resolve => setTimeout(resolve, 100));
                      } catch (cleanupError) {
                        console.error(`Error deleting remaining ${check.doctype} ${item.name}:`, cleanupError);
                      }
                    }
                    // Wait after cleaning up each doctype
                    await new Promise(resolve => setTimeout(resolve, 500));
                  }
                } catch (cleanupError) {
                  console.error(`Error during ${check.doctype} cleanup:`, cleanupError);
                }
              }
              
              // Additional comprehensive cleanup for all possible ToDo variations
              try {
                const allTodoFilters = [
                  [['reference_type', '=', 'Project'], ['reference_name', '=', projectName]],
                  [['reference_type', '=', 'Task'], ['reference_name', 'like', `%${projectName}%`]],
                  [['reference_type', '=', 'SubTask'], ['reference_name', 'like', `%${projectName}%`]],
                ];

                for (const filters of allTodoFilters) {
                  try {
                    const remainingTodosResponse = await getListCall({
                      doctype: 'ToDo',
                      fields: ['name'],
                      filters: filters,
                      limit_page_length: 1000
                    });
                    
                    const remainingTodos = remainingTodosResponse?.message || [];
                    if (remainingTodos.length > 0) {
                      console.log(`Found ${remainingTodos.length} remaining ToDo items with filters ${JSON.stringify(filters)}, deleting...`);
                      for (const todo of remainingTodos) {
                        try {
                          await deleteCall({
                            doctype: 'ToDo',
                            name: todo.name
                          });
                          await new Promise(resolve => setTimeout(resolve, 50));
                        } catch (cleanupError) {
                          console.error(`Error deleting remaining todo ${todo.name}:`, cleanupError);
                        }
                      }
                    }
                  } catch (filterError) {
                    console.error(`Error with ToDo filter ${JSON.stringify(filters)}:`, filterError);
                  }
                }
              } catch (cleanupError) {
                console.error('Error during comprehensive todo cleanup:', cleanupError);
              }
              
            } else {
              // Last attempt failed, extract detailed error information
              let detailedError = 'Unknown project deletion error';
              
              if (projectDeleteError && typeof projectDeleteError === 'object') {
                // Log the full error object for debugging
                console.error('Full project deletion error object:', JSON.stringify(projectDeleteError, null, 2));
                
                // Try to extract meaningful error message
                if (projectDeleteError.message) {
                  detailedError = projectDeleteError.message;
                } else if (projectDeleteError.exc) {
                  detailedError = projectDeleteError.exc;
                } else if (projectDeleteError._server_messages) {
                  try {
                    const serverMsgs = JSON.parse(projectDeleteError._server_messages);
                    if (Array.isArray(serverMsgs) && serverMsgs.length > 0) {
                      const parsed = JSON.parse(serverMsgs[0]);
                      detailedError = parsed.message || detailedError;
                    }
                  } catch (parseError) {
                    console.error('Error parsing server messages:', parseError);
                  }
                } else {
                  detailedError = JSON.stringify(projectDeleteError);
                }
              } else if (typeof projectDeleteError === 'string') {
                detailedError = projectDeleteError;
              }
              
              throw new Error(`Failed to delete project ${projectName} after ${maxProjectDeleteAttempts} attempts: ${detailedError}`);
            }
          }
        }
        
        return {
          success: true,
          deletedItems: {
            subtasks: deletedSubtasks,
            tasks: deletedTasks,
            phases: deletedPhases,
            project: 1
          }
        };

      } catch (error) {
        console.error('Error in cascade delete:', error);
        
        // Provide more detailed error information
        let errorMessage = 'Unknown error';
        if (error instanceof Error) {
          errorMessage = error.message;
        } else if (typeof error === 'string') {
          errorMessage = error;
        } else if (error && typeof error === 'object') {
          // Try to extract error message from various error formats
          errorMessage = (error as any).message || 
                        (error as any).error || 
                        (error as any).exc || 
                        JSON.stringify(error);
        }
        
        throw new Error(`Failed to delete project and related items: ${errorMessage}`);
      }
    };

    return { deleteProjectCascade };
  }
}

export const { useProjectCascadeDelete } = ProjectCascadeDeleteService;
