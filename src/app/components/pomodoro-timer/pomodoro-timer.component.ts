import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { PomodoroService, PomodoroState } from '../../services/pomodoro.service';
import { TaskService } from '../../services/task.service';
import { Task } from '../../models/task.model';

/**
 * Плавающий компонент Pomodoro-таймера
 * Отображается внизу экрана, позволяет запустить таймер на любой задаче
 */
@Component({
  selector: 'app-pomodoro-timer',
  templateUrl: './pomodoro-timer.component.html',
  styleUrls: ['./pomodoro-timer.component.scss'],
})
export class PomodoroTimerComponent implements OnInit, OnDestroy {
  /** Состояние таймера */
  state: PomodoroState = {
    taskId: null,
    remainingSeconds: 1500,
    totalSeconds: 1500,
    isRunning: false,
    status: 'idle',
  };

  /** Все задачи для выбора */
  tasks: Task[] = [];

  /** Выбранная задача для таймера */
  selectedTaskId: string = '';

  /** Таймер свёрнут/развёрнут */
  isExpanded = false;

  private subscription: Subscription | null = null;
  private tasksSubscription: Subscription | null = null;

  constructor(
    private pomodoroService: PomodoroService,
    private taskService: TaskService
  ) {}

  ngOnInit(): void {
    this.subscription = this.pomodoroService.state$.subscribe((state: PomodoroState) => {
      this.state = state;
      if (state.taskId) {
        this.selectedTaskId = state.taskId;
      }
    });

    this.tasksSubscription = this.taskService.tasks$.subscribe((tasks: Task[]) => {
      this.tasks = tasks;
      if (!this.selectedTaskId && tasks.length > 0 && !this.state.isRunning) {
        this.selectedTaskId = tasks[0].id;
      }
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.tasksSubscription?.unsubscribe();
  }

  /**
   * Запустить таймер
   */
  startTimer(): void {
    if (!this.selectedTaskId) return;
    this.pomodoroService.start(this.selectedTaskId);
    this.isExpanded = true;
  }

  /**
   * Остановить таймер вручную
   */
  stopTimer(): void {
    this.pomodoroService.stop();
  }

  /**
   * Получить отформатированное время
   */
  getFormattedTime(): string {
    return this.pomodoroService.formatTime(this.state.remainingSeconds);
  }

  /**
   * Название текущей задачи таймера
   */
  getCurrentTaskTitle(): string {
    if (!this.state.taskId) return '';
    const task = this.taskService.getTaskById(this.state.taskId);
    return task?.title || '';
  }

  /**
   * Получить статус таймера для отображения
   */
  getStatusLabel(): string {
    const map: Record<string, string> = {
      'idle': 'Готов',
      'running': 'Pomodoro',
      'completed': 'Завершено',
      'grace-period': 'Дополнительное время!',
      'penalty': 'Штраф!',
    };
    return map[this.state.status] || this.state.status;
  }

  /**
   * Получить цвет статуса
   */
  getStatusColor(): string {
    const map: Record<string, string> = {
      'idle': '#999',
      'running': '#7c4dff',
      'completed': '#81C784',
      'grace-period': '#FFB74D',
      'penalty': '#e57373',
    };
    return map[this.state.status] || '#999';
  }

  /**
   * Переключить развёрнутое состояние
   */
  toggleExpanded(): void {
    this.isExpanded = !this.isExpanded;
  }
}