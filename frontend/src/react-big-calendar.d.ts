declare module 'react-big-calendar' {
  import * as React from 'react';

  export interface Event {
    [key: string]: any;
  }

  export interface CalendarProps {
    localizer: any;
    events: any[];
    startAccessor?: string | ((event: any) => Date);
    endAccessor?: string | ((event: any) => Date);
    style?: React.CSSProperties;
    onSelectEvent?: (event: any) => void;
    eventPropGetter?: (event: any) => { style?: React.CSSProperties };
    components?: {
      event?: React.ComponentType<any>;
      toolbar?: React.ComponentType<any>;
      [key: string]: any;
    };
    messages?: any;
    culture?: string;
    view?: string;
    onView?: (view: string) => void;
    date?: Date;
    onNavigate?: (date: Date) => void;
    onDrillDown?: (date: Date, view: string) => void;
    defaultView?: string;
    views?: any[];
    popup?: boolean;
    selectable?: boolean;
    tooltipAccessor?: (event: any) => string;
  }

  export class Calendar extends React.Component<CalendarProps> {}

  export function dateFnsLocalizer(config: {
    format: any;
    parse: any;
    startOfWeek: any;
    getDay: any;
    locales?: any;
  }): any;

  export const Views: {
    MONTH: string;
    WEEK: string;
    DAY: string;
    AGENDA: string;
  };
}
