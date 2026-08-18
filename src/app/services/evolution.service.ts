import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { EvolutionState } from '../models/evolution.model';
import { StorageService } from './storage.service';

/**
 * Сервис системы эволюции
 * Управляет очками эволюции по сферам, начисляет очки при завершении задач,
 * применяет штрафы, определяет общий уровень эволюции
 */
@Injectable({
  providedIn: 'root',
})
export class EvolutionService {
  private readonly STORAGE_KEY = 'goalflow_evolution';

  private evolutionSubject = new BehaviorSubject<EvolutionState>({});

  /** Observable с состоянием эволюции */
  evolution$: Observable<EvolutionState> = this.evolutionSubject.asObservable();

  constructor(private storage: StorageService) {
    this.loadState();
  }

  /**
   * Загрузить состояние эволюции из localStorage
   */
  private loadState(): void {
    const state = this.storage.get<EvolutionState>(this.STORAGE_KEY, {});
    this.evolutionSubject.next(state);
  }

  /**
   * Сохранить состояние эволюции в localStorage
   */
  private saveState(state: EvolutionState): void {
    this.storage.set(this.STORAGE_KEY, state);
    this.evolutionSubject.next(state);
  }

  /**
   * Получить текущее состояние эволюции
   */
  getState(): EvolutionState {
    return { ...this.evolutionSubject.getValue() };
  }

  /**
   * Получить очки по конкретной сфере
   */
  getPoints(sphere: string): number {
    return this.evolutionSubject.getValue()[sphere] ?? 0;
  }

  /**
   * Получить суммарное количество очков
   */
  getTotalPoints(): number {
    const state = this.evolutionSubject.getValue();
    return Object.values(state as Record<string, number>).reduce((sum: number, points: number) => sum + (points ?? 0), 0);
  }

  /**
   * Начислить очки эволюции в сферу
   * @param sphere сфера жизни
   * @param points количество очков (обычно 1-3 в зависимости от приоритета)
   */
  addPoints(sphere: string, points: number): void {
    const state = this.getState();
    state[sphere] = (state[sphere] ?? 0) + points;
    this.saveState(state);
  }

  /**
   * Вычесть очки эволюции из сферы (штраф)
   * Если очков нет, ничего не вычитается
   */
  subtractPoints(sphere: string, points: number): void {
    const state = this.getState();
    const current = state[sphere] ?? 0;
    if (current <= 0) return;
    state[sphere] = Math.max(0, current - points);
    this.saveState(state);
  }

  /**
   * Начислить очки за завершённую задачу на основе приоритета
   * @param sphere сфера
   * @param priority приоритет задачи (low=1, medium=2, high=3)
   */
  awardTaskCompletion(sphere: string, priority: 'low' | 'medium' | 'high'): number {
    const pointsMap: Record<string, number> = { low: 1, medium: 2, high: 3 };
    const points = pointsMap[priority] ?? 1;
    this.addPoints(sphere, points);
    return points;
  }

  /**
   * Импортировать состояние эволюции (для восстановления из JSON)
   */
  importState(state: EvolutionState): void {
    this.saveState({ ...state });
  }
}
