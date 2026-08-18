import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Task } from '../models/task.model';
import { StorageService } from './storage.service';

/**
 * Сервис управления задачами
 * Хранит задачи в localStorage, предоставляет методы CRUD и Observable для реактивного обновления UI
 */
@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private readonly STORAGE_KEY = 'goalflow_tasks';

  private tasksSubject = new BehaviorSubject<Task[]>([]);

  /** Observable со списком всех задач */
  tasks$: Observable<Task[]> = this.tasksSubject.asObservable();

  constructor(private storage: StorageService) {
    this.loadTasks();
  }

  /**
   * Загрузить задачи из localStorage
   */
  private loadTasks(): void {
    const tasks = this.storage.get<Task[]>(this.STORAGE_KEY, []);
    this.tasksSubject.next(tasks);
  }

  /**
   * Сохранить задачи в localStorage и уведомить подписчиков
   */
  private saveTasks(tasks: Task[]): void {
    this.storage.set(this.STORAGE_KEY, tasks);
    this.tasksSubject.next(tasks);
  }

  /**
   * Получить текущий список задач
   */
  getTasks(): Task[] {
    return this.tasksSubject.getValue();
  }

  /**
   * Получить задачу по ID
   */
  getTaskById(id: string): Task | undefined {
    return this.getTasks().find((t) => t.id === id);
  }

  /**
   * Создать новую задачу
   */
  addTask(task: Omit<Task, 'id' | 'createdAt'>): Task {
    const current = this.getTasks();
    const newTask: Task = {
      ...task,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
    };
    this.saveTasks([...current, newTask]);
    return newTask;
  }

  /**
   * Добавить задачу с явно указанным ID (для импорта)
   */
  addTaskWithId(task: Task): Task {
    const current = this.getTasks();
    this.saveTasks([...current, task]);
    return task;
  }

  /**
   * Обновить задачу
   */
  updateTask(id: string, changes: Partial<Task>): void {
    const current = this.getTasks();
    const updated = current.map((task) => (task.id === id ? { ...task, ...changes } : task));
    this.saveTasks(updated);
  }

  /**
   * Удалить задачу и все подзадачи
   */
  deleteTask(id: string): void {
    const current = this.getTasks();
    // Найти все ID задач, которые нужно удалить (сама задача + все подзадачи рекурсивно)
    const toDelete = new Set<string>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const task of current) {
        if (task.parentId && toDelete.has(task.parentId) && !toDelete.has(task.id)) {
          toDelete.add(task.id);
          changed = true;
        }
      }
    }
    const remaining = current.filter((task) => !toDelete.has(task.id));
    this.saveTasks(remaining);
  }

  /**
   * Получить подзадачи задачи
   */
  getSubtasks(parentId: string): Task[] {
    return this.getTasks().filter((task) => task.parentId === parentId);
  }

  /**
   * Получить все подзадачи рекурсивно (все уровни вложенности)
   */
  getAllSubtasks(parentId: string): Task[] {
    const all = this.getTasks();
    const result: Task[] = [];
    const collectChildren = (pid: string) => {
      all.filter((t) => t.parentId === pid).forEach((child) => {
        result.push(child);
        collectChildren(child.id);
      });
    };
    collectChildren(parentId);
    return result;
  }

  /**
   * Получить корневые задачи (без родителя)
   */
  getRootTasks(): Task[] {
    return this.getTasks().filter((task) => !task.parentId);
  }

  /**
   * Получить завершённые задачи
   */
  getCompletedTasks(): Task[] {
    return this.getTasks().filter((task) => task.status === 'done');
  }

  /**
   * Завершить задачу — установить статус done и completedAt
   */
  completeTask(id: string): void {
    const now = new Date().toISOString();
    this.updateTask(id, { status: 'done', completedAt: now });
  }

  /**
   * Перевести задачу в другой статус
   */
  setStatus(id: string, status: Task['status']): void {
    const task = this.getTaskById(id);
    if (!task) return;

    const changes: Partial<Task> = { status };
    if (status === 'done') {
      changes.completedAt = new Date().toISOString();
    } else {
      changes.completedAt = undefined;
    }
    this.updateTask(id, changes);
  }

  /**
   * Добавить время к задаче (минуты)
   */
  addTimeSpent(id: string, minutes: number): void {
    const task = this.getTaskById(id);
    if (!task) return;
    this.updateTask(id, { timeSpent: (task.timeSpent || 0) + minutes });
  }

  /**
   * Генерация уникального ID
   */
  private generateId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 10)}`;
  }
}