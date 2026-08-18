import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { EvolutionService } from '../../services/evolution.service';
import { SPHERE_COLORS } from '../../models/evolution.model';

/**
 * Квест лог — журнал завершённых задач
 * Показывает выполненные задачи как игровые квесты с датами и очками
 */
@Component({
  selector: 'app-quest-log',
  templateUrl: './quest-log.component.html',
  styleUrls: ['./quest-log.component.scss'],
})
export class QuestLogComponent implements OnInit, OnDestroy {
  /** Завершённые задачи */
  completedTasks: (Task & { points: number })[] = [];

  /** Выбранный период группировки */
  grouping: 'day' | 'week' = 'day';

  private subscription: Subscription | null = null;

  constructor(
    private taskService: TaskService,
    private evolutionService: EvolutionService
  ) {}

  ngOnInit(): void {
    this.subscription = this.taskService.tasks$.subscribe(() => {
      this.loadCompleted();
    });
    this.loadCompleted();
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  /**
   * Загрузить завершённые задачи и вычислить очки
   */
  private loadCompleted(): void {
    const done = this.taskService.getCompletedTasks();
    const priorityMap: Record<string, number> = { low: 1, medium: 2, high: 3 };

    this.completedTasks = done.map((task) => ({
      ...task,
      points: priorityMap[task.priority] ?? 1,
    }));
  }

  /**
   * Получить сгруппированные квесты по дням
   */
  getGroupedByDay(): { date: string; label: string; tasks: (Task & { points: number })[] }[] {
    const groups = new Map<string, (Task & { points: number })[]>();

    this.completedTasks.forEach((task) => {
      if (!task.completedAt) return;
      const dateStr = task.completedAt.substring(0, 10);
      if (!groups.has(dateStr)) {
        groups.set(dateStr, []);
      }
      groups.get(dateStr)!.push(task);
    });

    return Array.from(groups.entries())
      .map(([date, tasks]) => ({
        date,
        label: new Date(date + 'T12:00:00').toLocaleDateString('ru-RU', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }),
        tasks: tasks.sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  /**
   * Получить сгруппированные квесты по неделям
   */
  getGroupedByWeek(): { label: string; tasks: (Task & { points: number })[] }[] {
    const groups = new Map<string, (Task & { points: number })[]>();

    this.completedTasks.forEach((task) => {
      if (!task.completedAt) return;
      const date = new Date(task.completedAt);
      // Получаем понедельник недели
      const day = (date.getDay() + 6) % 7;
      const monday = new Date(date);
      monday.setDate(date.getDate() - day);
      const mondayStr = monday.toISOString().substring(0, 10);

      if (!groups.has(mondayStr)) {
        groups.set(mondayStr, []);
      }
      groups.get(mondayStr)!.push(task);
    });

    return Array.from(groups.entries())
      .map(([mondayStr, tasks]) => {
        const monday = new Date(mondayStr + 'T12:00:00');
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        return {
          label: `${monday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} — ${sunday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}`,
          tasks: tasks.sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
        };
      })
      .sort((a, b) => b.tasks[0]?.completedAt?.localeCompare(a.tasks[0]?.completedAt || '') || 0);
  }

  /**
   * Получить цвет сферы
   */
  getSphereColor(sphere: string): string {
    return SPHERE_COLORS[sphere] || '#999';
  }

  /**
   * Сумма очков за группу
   */
  getGroupPoints(tasks: (Task & { points: number })[]): number {
    return tasks.reduce((sum, t) => sum + t.points, 0);
  }

  /**
   * Суммарное время (минуты) за группу
   */
  getGroupTime(tasks: (Task & { points: number })[]): number {
    return tasks.reduce((sum, t) => sum + (t.timeSpent || 0), 0);
  }

  /**
   * Отформатировать время
   */
  formatTime(minutes: number): string {
    if (!minutes) return '0м';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m}м`;
    if (m === 0) return `${h}ч`;
    return `${h}ч ${m}м`;
  }
}