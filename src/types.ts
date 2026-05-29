export interface ParsedEvent {
  titulo?: string;
  fecha_inicio?: string;
  duracion_minutos?: number;
  error?: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "bot" | "system";
  text: string;
  timestamp: string;
  parsedEvent?: ParsedEvent;
  rawJson?: string;
  isError?: boolean;
}

export interface CalendarEvent {
  id: string;
  titulo: string;
  fecha_inicio: string;
  duracion_minutos: number;
  addedAt: string;
}
