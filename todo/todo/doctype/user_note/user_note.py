# Copyright (c) 2025, kiet and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class UserNote(Document):
	def before_insert(self):
		"""Set user as current user if not set"""
		if not self.user:
			self.user = frappe.session.user
			
	def validate(self):
		"""Validate the document"""
		# Ensure user can only create/modify their own notes (unless System Manager)
		if not frappe.has_permission("User Note", "write") and self.user != frappe.session.user:
			frappe.throw("You can only create/modify your own notes")
			
		# Set default values
		if not self.date_created:
			self.date_created = frappe.utils.now()
			
	def before_save(self):
		"""Before save operations"""
		# Process tags - clean and format
		if self.tags:
			tags = [tag.strip() for tag in self.tags.split(',') if tag.strip()]
			self.tags = ', '.join(tags)