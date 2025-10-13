// Copyright (c) 2025, kiet and contributors
// For license information, please see license.txt

frappe.ui.form.on("User Note", {
	refresh(frm) {
		// Set user as current user for new documents
		if (frm.is_new()) {
			frm.set_value('user', frappe.session.user);
			frm.set_value('date_created', frappe.datetime.now_datetime());
		}
		
		// Add custom buttons
		if (!frm.is_new()) {
			frm.add_custom_button(__('Duplicate Note'), function() {
				frappe.new_doc('User Note', {
					title: frm.doc.title + ' (Copy)',
					note_type: frm.doc.note_type,
					content: frm.doc.content,
					tags: frm.doc.tags,
					priority: frm.doc.priority,
					is_private: frm.doc.is_private
				});
			});
		}
	},
	
	note_type(frm) {
		// Set default title based on note type
		if (frm.is_new() && !frm.doc.title) {
			let date = frappe.datetime.str_to_user(frappe.datetime.now_date());
			let type = frm.doc.note_type || 'General';
			frm.set_value('title', `${type} Note - ${date}`);
		}
	}
});