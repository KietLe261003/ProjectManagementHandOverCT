import type { EventParticipants } from './EventParticipants'
import type { DynamicLink } from '../Core/DynamicLink'

export interface Event{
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
	/**	Subject : Small Text	*/
	subject: string
	/**	Event Category : Select	*/
	event_category?: "Event" | "Meeting" | "Call" | "Sent/Received Email" | "Other"
	/**	Event Type : Select	*/
	event_type: "Private" | "Public"
	/**	Color : Color	*/
	color?: string
	/**	Send an email reminder in the morning : Check	*/
	send_reminder?: 0 | 1
	/**	Repeat this Event : Check	*/
	repeat_this_event?: 0 | 1
	/**	Starts on : Datetime	*/
	starts_on: string
	/**	Ends on : Datetime	*/
	ends_on?: string
	/**	Status : Select	*/
	status?: "Open" | "Completed" | "Closed" | "Cancelled"
	/**	Sender : Data	*/
	sender?: string
	/**	All Day : Check	*/
	all_day?: 0 | 1
	/**	Sync with Google Calendar : Check	*/
	sync_with_google_calendar?: 0 | 1
	/**	Add Video Conferencing : Check - via Google Meet	*/
	add_video_conferencing?: 0 | 1
	/**	Google Calendar : Link - Google Calendar	*/
	google_calendar?: string
	/**	Google Calendar ID : Data	*/
	google_calendar_id?: string
	/**	Google Calendar Event ID : Data	*/
	google_calendar_event_id?: string
	/**	Google Meet Link : Small Text	*/
	google_meet_link?: string
	/**	Pulled from Google Calendar : Check	*/
	pulled_from_google_calendar?: 0 | 1
	/**	Repeat On : Select	*/
	repeat_on?: "" | "Daily" | "Weekly" | "Monthly" | "Yearly"
	/**	Repeat Till : Date - Leave blank to repeat always	*/
	repeat_till?: string
	/**	Monday : Check	*/
	monday?: 0 | 1
	/**	Tuesday : Check	*/
	tuesday?: 0 | 1
	/**	Wednesday : Check	*/
	wednesday?: 0 | 1
	/**	Thursday : Check	*/
	thursday?: 0 | 1
	/**	Friday : Check	*/
	friday?: 0 | 1
	/**	Saturday : Check	*/
	saturday?: 0 | 1
	/**	Sunday : Check	*/
	sunday?: 0 | 1
	/**	Description : Text Editor	*/
	description?: string
	/**	Event Participants : Table - Event Participants	*/
	event_participants?: EventParticipants[]
	/**	Reference Document Type : Link - DocType	*/
	reference_doctype?: string
	/**	Reference Doc : Dynamic Link	*/
	reference_docname?: string
	/**	Links : Table - Dynamic Link	*/
	links?: DynamicLink[]
}