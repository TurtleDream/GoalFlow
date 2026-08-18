/**
 * Модель задачи GoalFlow
 */
export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string; // ISO date string
  tags: string[];
  sphere: string;
  parentId?: string;
  timeSpent: number; // minutes
  createdAt: string; // ISO date string
  completedAt?: string; // ISO date string
}