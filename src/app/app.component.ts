import { Component } from '@angular/core';
import { FilterCriteria } from './models/settings.model';

/**
 * Тип вкладки
 */
type Tab = 'tasks' | 'quests' | 'ai' | 'settings';

/**
 * Главный компонент приложения
 * Содержит навигацию по вкладкам и роутинг между ними
 */
@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent {
  /** Активная вкладка */
  activeTab: Tab = 'tasks';

  /** Текущие критерии фильтрации */
  currentFilter: FilterCriteria = {};

  /**
   * Переключить вкладку
   */
  switchTab(tab: Tab): void {
    this.activeTab = tab;
  }

  /**
   * Обработчик изменения фильтров
   */
  onFilterChanged(criteria: FilterCriteria): void {
    this.currentFilter = criteria;
  }
}
