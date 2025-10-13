# Copyright (c) 2025, kiet and Contributors
# See license.txt

import frappe
import unittest


class TestUserNote(unittest.TestCase):
	def test_user_note_creation(self):
		"""Test basic user note creation"""
		note = frappe.get_doc({
			"doctype": "User Note",
			"title": "Test Note",
			"content": "This is a test note",
			"note_type": "General",
			"user": "Administrator"
		})
		note.insert()
		
		self.assertEqual(note.title, "Test Note")
		self.assertEqual(note.note_type, "General")
		self.assertEqual(note.user, "Administrator")
		
		# Clean up
		note.delete()
		
	def test_user_permission(self):
		"""Test that users can only access their own notes"""
		# This would require proper test setup with different users
		pass