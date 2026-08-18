import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { EvolutionService } from '../../services/evolution.service';
import { FilterCriteria } from '../../models/settings.model';

/**
 * Компонент списка задач
 * Отображает задачи в виде дерева с отступами для подзадач.
 * Позволяет изменять статус, редактировать, удалять, запускать Pomodoro.
 */
@Component({
  selector: 'app-task-list',
  templateUrl: './task-list.component.html',
  styleUrls: ['./task-list.component.scss'],
})
export class TaskListComponent implements OnInit, OnChanges, OnDestroy {
  /** Все задачи */
  tasks: Task[] = [];

  /** ID задачи, находящейся в режиме редактирования */
  editingTaskId: string | null = null;

  /** Форма редактирования */
  editForm: {
    title: string;
    description: string;
    status: Task['status'];
    priority: Task['priority'];
    deadline: string;
    sphere: string;
    tags: string[];
    tagsInput: string;
    parentId: string;
  } = this.emptyEditForm();

  /** Допустимые сферы */
  spheres: string[] = ['Работа', 'Спорт', 'Учеба', 'Личная жизнь', 'Творчество', 'Развлечения', 'Здоровье', 'Дом', 'Саморазвитие'];

  /** Критерии фильтрации */
  @Input() filter: FilterCriteria = {};

  private subscription: Subscription | null = null;
  /** Все загруженные задачи (без фильтра) */
  private allTasks: Task[] = [];

  constructor(
    private taskService: TaskService,
    private evolutionService: EvolutionService
  ) {}

  ngOnInit(): void {
    this.subscription = this.taskService.tasks$.subscribe((tasks: Task[]) => {
      this.allTasks = tasks;
      this.applyFilters();
    });
  }

  /**
   * Применить фильтры к задачам
   */
  private applyFilters(): void {
    let filtered = [...this.allTasks];

    // Фильтр по статусу
    if (this.filter.status?.length) {
      filtered = filtered.filter((t) => this.filter.status!.includes(t.status));
    }

    // Фильтр по приоритету
    if (this.filter.priority?.length) {
      filtered = filtered.filter((t) => this.filter.priority!.includes(t.priority));
    }

    // Фильтр по сфере
    if (this.filter.sphere?.length) {
      filtered = filtered.filter((t) => this.filter.sphere!.includes(t.sphere));
    }

    // Фильтр по тегам
    if (this.filter.tags?.length) {
      filtered = filtered.filter((t) =>
        t.tags.some((tag) => this.filter.tags!.includes(tag))
      );
    }

    // Поиск по названию
    if (this.filter.search?.trim()) {
      const search = this.filter.search.trim().toLowerCase();
      filtered = filtered.filter((t) => t.title.toLowerCase().includes(search));
    }

    this.tasks = filtered;
  }

  /**
   * React on filter changes
   */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['filter']) {
      this.applyFilters();
    }
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  /**
   * Получить корневые задачи (без родителя), отсортированные по дате создания
   */
  getRootTasks(): Task[] {
    return this.tasks
      .filter((t) => !t.parentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /**
   * Получить подзадачи задачи, отсортированные по дате создания
   */
  getSubtasks(parentId: string): Task[] {
    return this.tasks
      .filter((t) => t.parentId === parentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /**
   * Проверить, есть ли подзадачи
   */
  hasSubtasks(taskId: string): boolean {
    return this.tasks.some((t) => t.parentId === taskId);
  }

  /**
   * Получить все родительские задачи для выпадающего списка
   */
  getPotentialParents(): Task[] {
    return this.tasks.filter((t) => t.id !== this.editingTaskId);
  }

  /**
   * Завершить задачу (статус done) с начислением очков эволюции
   */
  completeTask(task: Task): void {
    this.taskService.setStatus(task.id, 'done');
    // Начисляем очки эволюции
    const priorityMap: Record<string, number> = { low: 1, medium: 2, high: 3 };
    const points = priorityMap[task.priority] ?? 1;
    this.evolutionService.addPoints(task.sphere, points);
  }

  /**
   * Вернуть задачу в статус todo
   */
  reopenTask(task: Task): void {
    this.taskService.setStatus(task.id, 'todo');
  }

  /**
   * Удалить задачу
   */
  deleteTask(task: Task): void {
    if (confirm(`Удалить задачу «${task.title}» и все её подзадачи?`)) {
      this.taskService.deleteTask(task.id);
    }
  }

  /**
   * Начать редактирование задачи
   */
  startEdit(task: Task): void {
    this.editingTaskId = task.id;
    this.editForm = {
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      deadline: task.deadline ? task.deadline.substring(0, 10) : '',
      sphere: task.sphere,
      tags: [...task.tags],
      tagsInput: task.tags.join(', '),
      parentId: task.parentId || '',
    };
  }

  /**
   * Отменить редактирование
   */
  cancelEdit(): void {
    this.editingTaskId = null;
  }

  /**
   * Сохранить изменения задачи
   */
  saveEdit(): void {
    if (!this.editingTaskId || !this.editForm.title.trim()) return;

    const tags = this.parseTags(this.editForm.tagsInput);

    this.taskService.updateTask(this.editingTaskId, {
      title: this.editForm.title.trim(),
      description: this.editForm.description.trim(),
      status: this.editForm.status,
      priority: this.editForm.priority,
      deadline: this.editForm.deadline ? new Date(this.editForm.deadline + 'T12:00:00').toISOString() : undefined,
      sphere: this.editForm.sphere,
      tags,
      parentId: this.editForm.parentId || undefined,
    });

    this.cancelEdit();
  }

  /**
   * Разбить строку тегов на массив
   */
  private parseTags(input: string): string[] {
    return input
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
  }

  /**
   * Пустая форма редактирования
   */
  private emptyEditForm() {
    return {
      title: '',
      description: '',
      status: 'todo' as Task['status'],
      priority: 'medium' as Task['priority'],
      deadline: '',
      sphere: 'Работа',
      tags: [],
      tagsInput: '',
      parentId: '',
    };
  }

  /**
   * Вычислить глубину задачи для отступов
   */
  getIndentDepth(taskId: string): number {
    let depth = 0;
    let current = this.tasks.find((t) => t.id === taskId);
    while (current?.parentId) {
      depth++;
      current = this.tasks.find((t) => t.id === current!.parentId);
    }
    return depth;
  }

  /**
   * Получить текст статуса на русском
   */
  getStatusLabel(status: Task['status']): string {
    const map: Record<Task['status'], string> = {
      todo: 'К выполнению',
      'in-progress': 'В процессе',
      done: 'Выполнено',
    };
    return map[status] || status;
  }

  /**
   * Получить цвет статуса
   */
  getStatusColor(status: Task['status']): string {
    const map: Record<Task['status'], string> = {
      todo: '#7c6ba8',
      'in-progress': '#FFB74D',
      done: '#81C784',
    };
    return map[status] || '#999';
  }

  /**
   * Получить иконку приоритета
   */
  getPriorityLabel(priority: Task['priority']): string {
    const map: Record<Task['priority'], string> = {
      low: '🟢 Низкий',
      medium: '🟡 Средний',
      high: '🔴 Высокий',
    };
    return map[priority] || priority;
  }

  /**
   * Отформатировать время (минуты -> часы и минуты)
   */
  formatTime(minutes: number): string {
    if (!minutes) return '0м';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m}м`;
    if (m === 0) return `${h}ч`;
    return `${h}ч ${m}м`;
  }

  /**
   * Проверить, просрочен ли дедлайн
   */
  isOverdue(task: Task): boolean {
    if (!task.deadline || task.status === 'done') return false;
    return new Date(task.deadline) < new Date();
  }

  /**
   * Обработчик смены статуса (вызывается из дочерних компонентов)
   */
  onStatusChange(task: Task, status: Task['status']): void {
    this.taskService.setStatus(task.id, status);
  }

  /**
   * Получить количество очков за приоритет
   */
  getPriorityPoints(priority: Task['priority']): number {
    const map: Record<Task['priority'], number> = { low: 1, medium: 2, high: 3 };
    return map[priority] || 1;
  }

  /**
   * Отформатировать дату как dd.mm.yyyy
   */
  formatDate(isoDate: string): string {
    const date = new Date(isoDate);
    return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
}
