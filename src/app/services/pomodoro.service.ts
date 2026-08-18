import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, interval, Subscription } from 'rxjs';
import { EvolutionService } from './evolution.service';
import { TaskService } from './task.service';

/**
 * Состояние таймера Pomodoro
 */
export interface PomodoroState {
  taskId: string | null;
  remainingSeconds: number;
  totalSeconds: number; // 25 минут = 1500 секунд
  isRunning: boolean;
  status: 'idle' | 'running' | 'completed' | 'grace-period' | 'penalty';
}

/**
 * Сервис Pomodoro-таймера.
 *
 * Логика:
 * 1. Пользователь запускает таймер на задаче (25 минут = 1500 сек).
 * 2. По истечении 25 минут таймер переходит в 'grace-period' (5 минут).
 *    В этот период время добавляется к timeSpent задачи.
 * 3. Если пользователь вручную остановил таймер до истечения grace-period,
 *    время начисляется, штрафа нет.
 * 4. Если пользователь не остановил таймер в течение 5 минут (наступила
 *    ровно 30-я минута), применяется штраф: -1 очко из сферы задачи.
 * 5. Штраф не вычитается, если очков в сфере нет.
 */
@Injectable({
  providedIn: 'root',
})
export class PomodoroService implements OnDestroy {
  /** 25 минут в секундах */
  private readonly POMODORO_SECONDS = 25 * 60;
  /** 5 минут grace-периода в секундах */
  private readonly GRACE_SECONDS = 5 * 60;

  private stateSubject = new BehaviorSubject<PomodoroState>({
    taskId: null,
    remainingSeconds: this.POMODORO_SECONDS,
    totalSeconds: this.POMODORO_SECONDS,
    isRunning: false,
    status: 'idle',
  });

  /** Observable состояния таймера */
  state$: Observable<PomodoroState> = this.stateSubject.asObservable();

  private tickSubscription: Subscription | null = null;
  private startTimestamp: number | null = null;
  private endTimestamp: number | null = null;
  private currentTaskId: string | null = null;

  constructor(
    private taskService: TaskService,
    private evolutionService: EvolutionService
  ) {}

  ngOnDestroy(): void {
    this.stopTicker();
  }

  /**
   * Получить текущее состояние
   */
  getState(): PomodoroState {
    return this.stateSubject.getValue();
  }

  /**
   * Запустить Pomodoro для задачи.
   * Если таймер уже идёт для другой задачи, сначала остановить его.
   */
  start(taskId: string): void {
    // Останавливаем предыдущий таймер с начислением времени
    this.stop();

    const state: PomodoroState = {
      taskId,
      remainingSeconds: this.POMODORO_SECONDS,
      totalSeconds: this.POMODORO_SECONDS,
      isRunning: true,
      status: 'running',
    };
    this.currentTaskId = taskId;
    this.startTimestamp = Date.now();
    this.endTimestamp = null;
    this.stateSubject.next(state);
    this.startTicker();
  }

  /**
   * Остановить таймер вручную.
   * Начисляет потраченное время. Штрафа нет, если прошло не больше 30 минут
   * (т.е. таймер ещё в grace-периоде или раньше).
   */
  stop(): void {
    if (!this.currentTaskId || !this.startTimestamp) return;

    const elapsedSeconds = Math.floor((Date.now() - this.startTimestamp) / 1000);
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);
    const currentState = this.stateSubject.getValue();

    // Начисляем время задачи (в минутах)
    const minutesToAdd = Math.max(1, elapsedMinutes);
    this.taskService.addTimeSpent(this.currentTaskId, minutesToAdd);

    this.stopTicker();
    this.stateSubject.next({
      ...currentState,
      isRunning: false,
      status: 'idle',
    });
    this.currentTaskId = null;
    this.startTimestamp = null;
    this.endTimestamp = null;
  }

  /**
   * Внутренний тикер, вызываемый каждую секунду
   */
  private startTicker(): void {
    this.stopTicker();
    this.tickSubscription = interval(1000).subscribe(() => {
      const state = this.stateSubject.getValue();
      if (!state.isRunning || !this.startTimestamp) return;

      const now = Date.now();
      const elapsedSeconds = Math.floor((now - this.startTimestamp) / 1000);

      if (elapsedSeconds >= this.POMODORO_SECONDS + this.GRACE_SECONDS) {
        // Наступила 30-я минута — применять штраф
        this.applyPenaltyAndStop();
        return;
      }

      if (elapsedSeconds >= this.POMODORO_SECONDS) {
        // 25 минут прошло, но ещё grace-период (5 минут)
        const graceRemaining = this.POMODORO_SECONDS + this.GRACE_SECONDS - elapsedSeconds;
        this.stateSubject.next({
          ...state,
          remainingSeconds: graceRemaining,
          status: 'grace-period',
        });
        return;
      }

      // Обычный отчёт времени
      this.stateSubject.next({
        ...state,
        remainingSeconds: this.POMODORO_SECONDS - elapsedSeconds,
        status: 'running',
      });
    });
  }

  /**
   * Автоматическая остановка с применением штрафа (просрочен grace-период)
   */
  private applyPenaltyAndStop(): void {
    if (!this.currentTaskId) return;

    const task = this.taskService.getTaskById(this.currentTaskId);
    if (task) {
      // Штраф: -1 очко из сферы задачи
      this.evolutionService.subtractPoints(task.sphere, 1);
    }

    // Начисляем полное время (25+5 = 30 минут)
    this.taskService.addTimeSpent(this.currentTaskId, 30);

    const currentState = this.stateSubject.getValue();
    this.stopTicker();
    this.stateSubject.next({
      ...currentState,
      remainingSeconds: 0,
      isRunning: false,
      status: 'penalty',
    });
    this.currentTaskId = null;
    this.startTimestamp = null;
    this.endTimestamp = null;
  }

  /**
   * Остановить тикер интервала
   */
  private stopTicker(): void {
    if (this.tickSubscription) {
      this.tickSubscription.unsubscribe();
      this.tickSubscription = null;
    }
  }

  /**
   * Отформатировать оставшееся время в формат MM:SS
   */
  formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
}