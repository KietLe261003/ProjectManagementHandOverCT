
export interface EventParticipants{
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
	/**	Reference Document Type : Link - DocType	*/
	reference_doctype: string
	/**	Reference Name : Dynamic Link	*/
	reference_docname: string
	/**	Email : Data	*/
	email?: string
}