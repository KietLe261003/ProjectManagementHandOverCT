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
        
        // Step 1: Get all phases for this project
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
        }

        // Step 2: For each phase, delete all tasks (and their dependencies), then phase files, then the phase itself
        for (const phase of phases) {
          try {           
            // 2.1: Get all tasks of this phase
            let phaseTasks = [];
            try {
              const tasksResponse = await getListCall({
                doctype: 'Task',
                fields: ['name'],
                filters: [['custom_phase', '=', phase.name]],
                limit_page_length: 1000
              });
              phaseTasks = tasksResponse?.message || [];
            } catch (err) {
              console.error('Error fetching tasks for phase', phase.name, err);
            }

            // 2.2: For each task, delete dependencies then the task
            for (const task of phaseTasks) {
              try {
                // a. Delete all files attached to Task (and status_File)
                try {
                  const filesResponse = await getListCall({
                    doctype: 'File',
                    fields: ['name'],
                    filters: [
                      ['attached_to_doctype', '=', 'Task'],
                      ['attached_to_name', '=', task.name]
                    ],
                    limit_page_length: 1000
                  });
                  const files = filesResponse?.message || [];
                  
                  for (const file of files) {
                    // Delete status_File records linked to this file
                    try {
                      const statusFileResponse = await getListCall({
                        doctype: 'status_File',
                        fields: ['name', 'file_name'],
                        filters: [],
                        limit_page_length: 0
                      });
                      const allStatusFiles = statusFileResponse?.message || [];
                      const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);

                      for (const statusFile of matchingStatusFiles) {
                        try {
                          await deleteCall({ doctype: 'status_File', name: statusFile.name });
                        } catch (e) {
                          console.error('Error deleting status_File:', statusFile.name, e);
                        }
                      }
                    } catch (e) {
                      console.warn('Could not delete status_File for file:', file.name, e);
                    }
                    
                    // Delete File
                    try {
                      await deleteCall({ doctype: 'File', name: file.name });
                    } catch (e) {
                      console.error('Error deleting file:', file.name, e);
                    }
                  }
                } catch (e) {
                  console.error('Error fetching files for task', task.name, e);
                }

                // b. Delete TaskTeam_Approver
                try {
                  const approverResponse = await getListCall({
                    doctype: 'TaskTeam_Approver',
                    fields: ['name'],
                    filters: [['task', '=', task.name]],
                    limit_page_length: 1000
                  });
                  const approvers = approverResponse?.message || [];
                  
                  for (const approver of approvers) {
                    try {
                      await deleteCall({ doctype: 'TaskTeam_Approver', name: approver.name });
                    } catch (e) {
                      console.error('Error deleting TaskTeam_Approver:', approver.name, e);
                    }
                  }
                } catch (e) {
                  console.error('Error deleting TaskTeam_Approver for task', task.name, e);
                }

                // c. Delete SubTasks (with their files and status_File)
                try {
                  const subtaskResponse = await getListCall({
                    doctype: 'SubTask',
                    fields: ['name'],
                    filters: [['task', '=', task.name]],
                    limit_page_length: 1000
                  });
                  const subtasks = subtaskResponse?.message || [];
                  
                  for (const subtask of subtasks) {
                    try {
                      // Delete SubTask files first
                      const subtaskFilesResponse = await getListCall({
                        doctype: 'File',
                        fields: ['name'],
                        filters: [
                          ['attached_to_doctype', '=', 'SubTask'],
                          ['attached_to_name', '=', subtask.name]
                        ],
                        limit_page_length: 1000
                      });
                      const subtaskFiles = subtaskFilesResponse?.message || [];
                      
                      for (const file of subtaskFiles) {
                        // Delete status_File for subtask file
                        try {
                          const statusFileResponse = await getListCall({
                            doctype: 'status_File',
                            fields: ['name', 'file_name'],
                            filters: [],
                            limit_page_length: 0
                          });
                          const allStatusFiles = statusFileResponse?.message || [];
                          const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);

                          for (const statusFile of matchingStatusFiles) {
                            await deleteCall({ doctype: 'status_File', name: statusFile.name });
                          }
                        } catch (e) {
                          console.warn('Could not delete status_File for subtask file:', file.name);
                        }
                        
                        // Delete subtask file
                        try {
                          await deleteCall({ doctype: 'File', name: file.name });
                        } catch (e) {
                          console.error('Error deleting subtask file:', file.name, e);
                        }
                      }
                      
                      // Now delete the SubTask
                      await deleteCall({ doctype: 'SubTask', name: subtask.name });
                      deletedSubtasks++;
                    } catch (e) {
                      console.error('Error deleting SubTask:', subtask.name, e);
                    }
                  }
                } catch (e) {
                  console.error('Error deleting SubTasks for task', task.name, e);
                }

                // d. Delete Task
                await deleteCall({ doctype: 'Task', name: task.name });
                deletedTasks++;
              } catch (e) {
                console.error('Error deleting Task', task.name, e);
              }
            }

            // 2.3: Delete all files attached to Phase (and status_File)
            try {
              const filesResponse = await getListCall({
                doctype: 'File',
                fields: ['name'],
                filters: [
                  ['attached_to_doctype', '=', 'project_phase'],
                  ['attached_to_name', '=', phase.name]
                ],
                limit_page_length: 1000
              });
              const files = filesResponse?.message || [];
              
              for (const file of files) {
                // Delete status_File
                try {
                  const statusFileResponse = await getListCall({
                    doctype: 'status_File',
                    fields: ['name', 'file_name'],
                    filters: [],
                    limit_page_length: 0
                  });
                  const allStatusFiles = statusFileResponse?.message || [];
                  const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);

                  for (const statusFile of matchingStatusFiles) {
                    try {
                      await deleteCall({ doctype: 'status_File', name: statusFile.name });
                    } catch (e) {
                      console.error('Error deleting status_File:', statusFile.name, e);
                    }
                  }
                } catch (e) {
                  console.warn('Could not delete status_File for file:', file.name, e);
                }
                
                // Delete File
                try {
                  await deleteCall({ doctype: 'File', name: file.name });
                } catch (e) {
                  console.error('Error deleting file:', file.name, e);
                }
              }
            } catch (e) {
              console.error('Error fetching files for phase', phase.name, e);
            }

            // 2.4: Delete Phase
            await deleteCall({ doctype: 'project_phase', name: phase.name });
            deletedPhases++;
            // Small delay to prevent overwhelming the server
            await new Promise(resolve => setTimeout(resolve, 100));
          } catch (error) {
            console.error(`Error processing phase ${phase.name}:`, error);
          }
        }
        
        if (phases.length > 0) {
          // Wait a bit before proceeding to other deletions
          await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        // Step 3: Handle any remaining tasks not linked to phases (orphaned tasks)
        let orphanedTasks = [];
        try {
          const tasksResponse = await getListCall({
            doctype: 'Task',
            fields: ['name'],
            filters: [['project', '=', projectName]],
            limit_page_length: 1000
          });
          orphanedTasks = tasksResponse?.message || [];
        } catch (taskFetchError) {
          console.error('Error fetching orphaned tasks:', taskFetchError);
        }

        // Delete orphaned tasks with same dependency handling
        for (const task of orphanedTasks) {
          try {
            // Delete task files and status_File
            const filesResponse = await getListCall({
              doctype: 'File',
              fields: ['name'],
              filters: [
                ['attached_to_doctype', '=', 'Task'],
                ['attached_to_name', '=', task.name]
              ],
              limit_page_length: 1000
            });
            const files = filesResponse?.message || [];
            
            for (const file of files) {
              const statusFileResponse = await getListCall({
                doctype: 'status_File',
                fields: ['name', 'file_name'],
                filters: [],
                limit_page_length: 0
              });
              const allStatusFiles = statusFileResponse?.message || [];
              const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);

              for (const statusFile of matchingStatusFiles) {
                await deleteCall({ doctype: 'status_File', name: statusFile.name });
              }
              await deleteCall({ doctype: 'File', name: file.name });
            }

            // Delete TaskTeam_Approver
            const approverResponse = await getListCall({
              doctype: 'TaskTeam_Approver',
              fields: ['name'],
              filters: [['task', '=', task.name]],
              limit_page_length: 1000
            });
            const approvers = approverResponse?.message || [];
            for (const approver of approvers) {
              await deleteCall({ doctype: 'TaskTeam_Approver', name: approver.name });
            }

            // Delete SubTasks
            const subtaskResponse = await getListCall({
              doctype: 'SubTask',
              fields: ['name'],
              filters: [['task', '=', task.name]],
              limit_page_length: 1000
            });
            const subtasks = subtaskResponse?.message || [];
            for (const subtask of subtasks) {
              // Delete subtask files
              const subtaskFilesResponse = await getListCall({
                doctype: 'File',
                fields: ['name'],
                filters: [
                  ['attached_to_doctype', '=', 'SubTask'],
                  ['attached_to_name', '=', subtask.name]
                ],
                limit_page_length: 1000
              });
              const subtaskFiles = subtaskFilesResponse?.message || [];
              for (const file of subtaskFiles) {
                const statusFileResponse = await getListCall({
                  doctype: 'status_File',
                  fields: ['name', 'file_name'],
                  filters: [],
                  limit_page_length: 0
                });
                const allStatusFiles = statusFileResponse?.message || [];
                const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);
                for (const statusFile of matchingStatusFiles) {
                  await deleteCall({ doctype: 'status_File', name: statusFile.name });
                }
                await deleteCall({ doctype: 'File', name: file.name });
              }
              await deleteCall({ doctype: 'SubTask', name: subtask.name });
              deletedSubtasks++;
            }

            // Delete Task
            await deleteCall({ doctype: 'Task', name: task.name });
            deletedTasks++;
          } catch (error) {
            console.error(`Error deleting orphaned task ${task.name}:`, error);
          }
        }
        
        if (orphanedTasks.length > 0) {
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

        // Step 6.5: Delete any remaining Files attached to project
        // (Task and SubTask files were already deleted in Step 2 and 3)
        try {
          const filesResponse = await getListCall({
            doctype: 'File',
            fields: ['name'],
            filters: [
              ['attached_to_doctype', '=', 'Project'],
              ['attached_to_name', '=', projectName]
            ],
            limit_page_length: 1000
          });
          
          const files = filesResponse?.message || [];
          
          // First, get all status_File records
          let allStatusFiles: any[] = [];
          try {
            const statusFileResponse = await getListCall({
              doctype: 'status_File',
              fields: ['name', 'file_name'],
              filters: [],
              limit_page_length: 0
            });
            allStatusFiles = statusFileResponse?.message || [];
          } catch (error) {
            console.error('Error fetching status_File records:', error);
          }
          
          for (const file of files) {
            try {
              // First, delete status_File records linked to this file
              const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);
              for (const statusFile of matchingStatusFiles) {
                try {
                  await deleteCall({
                    doctype: 'status_File',
                    name: statusFile.name
                  });
                  await new Promise(resolve => setTimeout(resolve, 50));
                } catch (statusError) {
                  console.error(`Error deleting status_File ${statusFile.name}:`, statusError);
                }
              }
              
              // Then delete the File itself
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
          console.error('Error handling project file deletions:', error);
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
