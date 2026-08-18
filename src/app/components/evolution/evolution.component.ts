import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { SPHERE_TO_COMPONENT, SPHERE_COLORS, EVOLUTION_STAGES, SPHERES } from '../../models/evolution.model';
import { EvolutionService } from '../../services/evolution.service';

/**
 * Компонент визуализации эволюции
 * Показывает прогресс эволюции по каждой сфере (части существа)
 * и общий уровень эволюции с этапами (клетка, существо, племя, цивилизация, космос)
 */
@Component({
  selector: 'app-evolution',
  templateUrl: './evolution.component.html',
  styleUrls: ['./evolution.component.scss'],
})
export class EvolutionComponent implements OnInit, OnDestroy {
  /** Данные для отображения прогресса по сферам */
  sphereProgress: { sphere: string; component: string; points: number; color: string }[] = [];

  /** Общее количество очков */
  totalPoints = 0;

  /** Текущий этап эволюции */
  currentStage: string = 'Клетка';
  currentStageIcon: string = '🦠';

  /** Прогресс до следующего этапа (0-100%) */
  nextStageProgress = 0;

  private subscription: Subscription | null = null;

  constructor(private evolutionService: EvolutionService) {}

  ngOnInit(): void {
    this.subscription = this.evolutionService.evolution$.subscribe(() => {
      this.updateDisplay();
    });
    this.updateDisplay();
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  /**
   * Обновить данные для отображения
   */
  private updateDisplay(): void {
    const state = this.evolutionService.getState();
    this.totalPoints = this.evolutionService.getTotalPoints();

    // Строим прогресс по каждой известной сфере
    this.sphereProgress = SPHERES.map((sphere) => ({
      sphere,
      component: SPHERE_TO_COMPONENT[sphere] || sphere,
      points: state[sphere] ?? 0,
      color: SPHERE_COLORS[sphere] || '#999',
    }));

    // Определяем текущий этап эволюции
    let currentStageIdx = 0;
    for (let i = 0; i < EVOLUTION_STAGES.length; i++) {
      if (this.totalPoints >= EVOLUTION_STAGES[i].minPoints) {
        currentStageIdx = i;
      }
    }
    this.currentStage = EVOLUTION_STAGES[currentStageIdx].name;
    this.currentStageIcon = EVOLUTION_STAGES[currentStageIdx].icon;

    // Прогресс до следующего этапа
    const current = EVOLUTION_STAGES[currentStageIdx];
    const next = EVOLUTION_STAGES[currentStageIdx + 1];
    if (next) {
      const range = next.minPoints - current.minPoints;
      this.nextStageProgress = Math.min(100, Math.max(0, ((this.totalPoints - current.minPoints) / range) * 100));
    } else {
      this.nextStageProgress = 100;
    }
  }

  /**
   * Получить максимальное количество очков по сфере для масштабирования прогресс-бара
   */
  getMaxPoints(): number {
    // Берём максимум из всех сфер (минимум 1)
    const max = Math.max(1, ...this.sphereProgress.map((s) => s.points));
    return max;
  }
}