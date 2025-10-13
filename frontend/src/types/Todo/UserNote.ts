
export interface UserNote{
	name: string
	creation: string
	modified: string
	owner: string
	modified_by: string
	docstatus: 0 | 1 | 2
	parent?: string
	parentfield?: string
	parenttype?: string
	idx?: number
	/**	Title : Data	*/
	title: string
	/**	Note Type : Select	*/
	note_type: "General" | "Meeting" | "Task" | "Idea" | "Reminder"
	/**	User : Link - User	*/
	user: string
	/**	Date Created : Datetime	*/
	date_created: string
	/**	Content : Text Editor	*/
	content: string
	/**	Tags : Data - Comma-separated tags for better organization	*/
	tags?: string
	/**	Private Note : Check - Check if this note should be private to the user	*/
	is_private?: 0 | 1
	/**	Priority : Select	*/
	priority?: "Low" | "Medium" | "High" | "Urgent"
}