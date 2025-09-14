// Client-side redirect for non-Administrator users accessing /app
(function() {
    'use strict';
    
    // Only proceed if we're on an app page
    if (!window.location.pathname.startsWith('/app')) {
        return;
    }
    
    console.log('Access control script loaded for:', window.location.pathname);
    
    // Function to check role via API (most reliable method)
    function checkRoleViaAPI(roleName, callback) {
        // Use the enhanced session validation endpoint for consistency
        fetch('/api/method/todo.auth_api.validate_session_consistency', {
            method: 'GET',
            credentials: 'include',
            cache: 'no-cache',
            headers: {
                'Accept': 'application/json',
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache'
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.message && data.message.valid) {
                const userRoles = data.message.roles || [];
                const hasRole = userRoles.includes(roleName);
                const isAdmin = data.message.is_administrator || false;
                console.log('Session validation - User:', data.message.user, 'Session ID:', data.message.session_id);
                console.log('Roles:', userRoles, 'Has role:', hasRole, 'Is Admin:', isAdmin);
                callback(hasRole, isAdmin, data.message.user);
            } else {
                console.log('Session validation failed:', data.message ? data.message.reason : 'Unknown error');
                callback(false, false, null);
            }
        })
        .catch(error => {
            console.error('Session validation error:', error);
            // Fallback to the original role check API
            fetch('/api/method/todo.api.get_current_user_roles', {
                method: 'GET',
                credentials: 'include',
                cache: 'no-cache',
                headers: {
                    'Accept': 'application/json',
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache'
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.message && data.message.success) {
                    const userRoles = data.message.roles || [];
                    const hasRole = userRoles.includes(roleName);
                    const isAdmin = data.message.is_administrator || false;
                    console.log('Fallback API Role check - User:', data.message.user, 'Roles:', userRoles);
                    callback(hasRole, isAdmin, data.message.user);
                } else {
                    callback(false, false, null);
                }
            })
            .catch(fallbackError => {
                console.error('Fallback role check also failed:', fallbackError);
                callback(false, false, null);
            });
        });
    }
    
    // Function to check if user has specific role (with multiple fallbacks)
    function hasRole(roleName, callback) {
        try {
            // Primary: Always use API for consistency across browser instances
            checkRoleViaAPI(roleName, callback);
        } catch (error) {
            console.error('Error checking user role:', error);
            callback(false, false, null);
        }
    }
    
    // Function to check user permissions
    function checkUserPermissions() {
        try {
            console.log('Starting permission check...');
            
            // Always use API-based role checking for consistency
            hasRole('Projects Manager', function(hasProjectsManager, isAdmin, user) {
                console.log('Permission check result:', {
                    user: user,
                    hasProjectsManager: hasProjectsManager,
                    isAdmin: isAdmin
                });
                
                if (!user || user === 'Guest') {
                    console.log('No valid user session, redirecting to login...');
                    window.location.replace('/login?redirect-to=' + encodeURIComponent(window.location.pathname));
                    return;
                }
                
                // Allow Administrator to access /app
                if (isAdmin) {
                    console.log('Administrator access granted for:', user);
                    return;
                }
                
                // Allow users with Projects Manager role to access /app
                if (hasProjectsManager) {
                    console.log('Projects Manager access granted for:', user);
                    return;
                }
                
                // Show access denied message and redirect
                console.log('Access denied for user:', user);
                
                // Show a brief message before redirect
                if (document.body) {
                    const messageDiv = document.createElement('div');
                    messageDiv.innerHTML = `
                        <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
                                    background: white; z-index: 10000; display: flex; 
                                    align-items: center; justify-content: center; flex-direction: column;">
                            <div style="text-align: center; padding: 20px;">
                                <h2 style="color: #e74c3c; margin-bottom: 10px;">⚠️ Truy cập bị từ chối</h2>
                                <p style="color: #666; margin-bottom: 15px;">Bạn không có quyền truy cập trang này.</p>
                                <p style="color: #666; margin-bottom: 20px;">Chỉ Administrator hoặc Projects Manager mới được phép truy cập.</p>
                                <p style="color: #3498db;">Đang chuyển hướng về Todo App...</p>
                                <p style="color: #999; font-size: 12px;">User: ${user}</p>
                            </div>
                        </div>
                    `;
                    document.body.appendChild(messageDiv);
                }
                
                // Redirect after a short delay
                setTimeout(function() {
                    window.location.replace('/todo');
                }, 2000);
            });
            
        } catch (error) {
            console.error('Error checking user permissions:', error);
            // Try again on error
            setTimeout(checkUserPermissions, 1000);
        }
    }
    
    // Start checking when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            setTimeout(checkUserPermissions, 100);
        });
    } else {
        setTimeout(checkUserPermissions, 100);
    }
    
})();
