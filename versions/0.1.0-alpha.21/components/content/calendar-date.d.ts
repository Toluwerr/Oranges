export declare function parseDay(value: string): Date;
export declare function dayKey(date: Date): string;
export declare function todayKey(): string;
export declare function addDays(date: Date, days: number): Date;
export declare function monthStart(value: string): Date;
export declare function shiftMonth(date: Date, months: number): Date;
export declare function dateFormatter(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat;
