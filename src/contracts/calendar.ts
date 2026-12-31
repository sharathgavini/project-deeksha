export type CalendarRequest =
  | { action: "connect" | "disconnect" | "status" }
  | { action: "authorize"; state: string; code: string }
  | { action: "list"; day: string }
  | { action: "sync"; entry: string; alert: number | null; guest?: string };
export type CalendarResult = {
  url?: string;
  enabled?: boolean;
  connected?: boolean;
  message?: string;
  entries?: Array<{
    id: string;
    title: string;
    time: string;
    alert: number | null;
  }>;
};
