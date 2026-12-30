export type ProjectCategory = 'نانو' | 'عمل' | 'شخصي' | 'تعلم' | 'صحة';
export type Priority = 'عالية' | 'متوسطة' | 'منخفضة';
export type TaskStatus = 'قيد الانتظار' | 'جاري التنفيذ' | 'مكتمل';

export interface TaskItem {
  id: string;
  title: string;
  category: ProjectCategory;
  priority: Priority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  estHours?: string;
  notes?: string;
  source?: 'manual' | 'ai' | 'gmail';
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  category: ProjectCategory;
  location?: string;
  notes?: string;
  syncedWithGoogle?: boolean;
}

export interface HabitItem {
  id: string;
  title: string;
  targetDays: string;
  completedDates: string[]; // YYYY-MM-DD[]
  streak: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: ProjectCategory;
  updatedAt: string;
  pinned?: boolean;
}

export interface SyncConfig {
  gistId: string;
  githubToken: string;
  lastSyncedAt: string | null;
  autoSync: boolean;
}

export interface LifeOSData {
  version: number;
  updatedAt: string;
  tasks: TaskItem[];
  events: CalendarEvent[];
  habits: HabitItem[];
  notes: NoteItem[];
}
