import type { ComponentHandle } from "../contract.js";
export interface CalendarProps {
    label: string;
    month: string;
    selected: string | null;
    min: string | null;
    max: string | null;
    weekStartsOn: number;
    locale: string | undefined;
    markedDates: readonly string[];
    onChange: ((date: string) => void) | null;
    onMonthChange: ((month: string) => void) | null;
}
export type CalendarHandle = ComponentHandle<CalendarProps, HTMLDivElement>;
export declare function createCalendar(options?: Partial<CalendarProps>, ownerDocument?: Document): CalendarHandle;
