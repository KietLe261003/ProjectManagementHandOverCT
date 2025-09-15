import frappe
from frappe import _
from frappe.utils import get_url
import json

@frappe.whitelist(allow_guest=True)
def todo_login(usr, pwd, remember_me=0):
    """Custom login API for Todo app"""
    try:
        # Initialize login manager
        login_manager = frappe.auth.LoginManager()
        
        # Authenticate user
        login_manager.authenticate(user=usr, pwd=pwd)
        login_manager.post_login()
        
        # Set remember me cookie if requested
        if frappe.utils.cint(remember_me):
            frappe.local.cookie_manager.set_cookie("remember_me", "1", expires=365*24*60*60)
        
        # Ensure session consistency across browser instances
        frappe.local.cookie_manager.set_cookie("sid", frappe.session.sid, 
                                               expires=None,  # Session cookie
                                               httponly=True, 
                                               secure=False,  # Set to True in production
                                               samesite='Lax')
        
        # Check user permissions
        user = frappe.session.user
        if user == "Guest":
            frappe.throw(_("Login failed"))
            
        # Get user roles for response
        user_roles = frappe.get_roles(user)
        
        # Prepare response
        response = {
            "message": "success",
            "user": user,
            "roles": user_roles,
            "redirect_to": "/todo" if user != "Administrator" else "/app"
        }
        
        frappe.logger().info(f"Login successful for {user} with roles: {user_roles}")
        return response
        
    except frappe.exceptions.AuthenticationError:
        frappe.local.response["http_status_code"] = 401
        frappe.throw(_("Tên đăng nhập hoặc mật khẩu không đúng"))
        
    except Exception as e:
        frappe.log_error(f"Login error: {str(e)}", "Todo Login Error")
        frappe.local.response["http_status_code"] = 500
        frappe.throw(_("Đã xảy ra lỗi trong quá trình đăng nhập"))

@frappe.whitelist(allow_guest=True)
def get_login_status():
    """Check current login status with enhanced validation"""
    user = frappe.session.user
    
    if user and user != "Guest":
        # Get fresh user roles from database
        user_roles = frappe.get_roles(user)
        
        # Validate that user still exists and is enabled
        try:
            user_doc = frappe.get_doc("User", user)
            if user_doc.enabled == 0:
                return {"logged_in": False, "reason": "User disabled"}
        except frappe.DoesNotExistError:
            return {"logged_in": False, "reason": "User not found"}
        
        return {
            "logged_in": True,
            "user": user,
            "roles": user_roles,
            "has_projects_manager": "Projects Manager" in user_roles,
            "is_administrator": user == "Administrator" or "Administrator" in user_roles,
            "redirect_to": "/todo" if user != "Administrator" else "/app"
        }
    else:
        return {
            "logged_in": False,
            "reason": "Not authenticated"
        }

@frappe.whitelist()
def todo_logout():
    """Custom logout for Todo app"""
    try:
        # Clear session and login manager
        frappe.local.login_manager.logout()
        
        # Force clear session data
        if hasattr(frappe.local, 'session'):
            frappe.local.session = None
            
        # Clear all cookies
        if hasattr(frappe.local, 'cookie_manager'):
            cookies_to_clear = ['sid', 'user_id', 'full_name', 'user_image', 'system_user']
            for cookie in cookies_to_clear:
                frappe.local.cookie_manager.delete_cookie(cookie)
        
        # Force session refresh on next request
        frappe.local.flags.ignore_permissions = True
        
        return {
            "message": "success",
            "redirect_to": "/login",
            "clear_cache": True
        }
    except Exception as e:
        frappe.log_error(f"Logout error: {str(e)}", "Todo Logout Error")
        frappe.throw(_("Đã xảy ra lỗi trong quá trình đăng xuất"))

@frappe.whitelist()
def validate_session_consistency():
    """Validate session consistency across browser instances"""
    try:
        user = frappe.session.user
        
        if not user or user == "Guest":
            return {
                "valid": False,
                "reason": "No valid session"
            }
        
        # Get current session ID
        current_sid = frappe.session.sid
        
        # Get user roles
        user_roles = frappe.get_roles(user)
        
        # Check if user document is still valid
        user_doc = frappe.get_doc("User", user)
        if user_doc.enabled == 0:
            return {
                "valid": False,
                "reason": "User account disabled"
            }
        
        return {
            "valid": True,
            "user": user,
            "session_id": current_sid,
            "roles": user_roles,
            "has_projects_manager": "Projects Manager" in user_roles,
            "is_administrator": user == "Administrator" or "Administrator" in user_roles,
            "timestamp": frappe.utils.now()
        }
        
    except Exception as e:
        frappe.log_error(f"Session validation error: {str(e)}", "Session Validation Error")
        return {
            "valid": False,
            "reason": f"Validation error: {str(e)}"
        }
