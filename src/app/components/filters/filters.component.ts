import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { FilterCriteria, FilterPreset } from '../../models/settings.model';
import { TaskPriority, TaskStatus } from '../../models/task.model';
import { SettingsService } from '../../services/settings.service';
import { SPHERES } from '../../models/evolution.model';
import { TaskService } from '../../services/task.service';
import { Task } from '../../models/task.model';

/**
 * Компонент фильтрации задач
 * Позволяет фильтровать по статусу, приоритету, сфере, тегам, поиску.
 * Поддерживает сохранение пресетов фильтров.
 */
@Component({
  selector: 'app-filters',
  templateUrl: './filters.component.html',
  styleUrls: ['./filters.component.scss'],
})
export class FiltersComponent implements OnInit {
  /** Критерии фильтрации */
  criteria: FilterCriteria = {};

  /** Сохранённые пресеты */
  presets: FilterPreset[] = [];

  /** Сферы */
  spheres = SPHERES;

  /** Все доступные теги (уникальные из задач) */
  availableTags: string[] = [];

  /** Название нового пресета */
  newPresetName = '';

  /** Признак того, что фильтр применён */
  isFiltering = false;

  @Output() filterChanged = new EventEmitter<FilterCriteria>();

  constructor(
    private settingsService: SettingsService,
    private taskService: TaskService
  ) {}

  ngOnInit(): void {
    this.presets = this.settingsService.getFilterPresets();

    // Собираем все теги из задач
    this.taskService.tasks$.subscribe((tasks: Task[]) => {
      const tags = new Set<string>();
      tasks.forEach((t) => t.tags.forEach((tag) => tags.add(tag)));
      this.availableTags = Array.from(tags).sort();
    });

    // Эмитим начальное состояние
    this.emitFilter();
  }

  /**
   * Установить флаг статуса
   */
  toggleStatus(status: TaskStatus): void {
    const statuses = new Set(this.criteria.status || []);
    if (statuses.has(status)) {
      statuses.delete(status);
    } else {
      statuses.add(status);
    }
    this.criteria.status = statuses.size > 0 ? Array.from(statuses) : undefined;
    this.applyFilter();
  }

  /**
   * Проверить, выбран ли статус
   */
  isStatusSelected(status: TaskStatus): boolean {
    return this.criteria.status?.includes(status) || false;
  }

  /**
   * Установить флаг приоритета
   */
  togglePriority(priority: TaskPriority): void {
    const priorities = new Set(this.criteria.priority || []);
    if (priorities.has(priority)) {
      priorities.delete(priority);
    } else {
      priorities.add(priority);
    }
    this.criteria.priority = priorities.size > 0 ? Array.from(priorities) : undefined;
    this.applyFilter();
  }

  /**
   * Проверить, выбран ли приоритет
   */
  isPrioritySelected(priority: TaskPriority): boolean {
    return this.criteria.priority?.includes(priority) || false;
  }

  /**
   * Установить флаг сферы
   */
  toggleSphere(sphere: string): void {
    const spheres = new Set(this.criteria.sphere || []);
    if (spheres.has(sphere)) {
      spheres.delete(sphere);
    } else {
      spheres.add(sphere);
    }
    this.criteria.sphere = spheres.size > 0 ? Array.from(spheres) : undefined;
    this.applyFilter();
  }

  /**
   * Проверить, выбрана ли сфера
   */
  isSphereSelected(sphere: string): boolean {
    return this.criteria.sphere?.includes(sphere) || false;
  }

  /**
   * Установить флаг тега
   */
  toggleTag(tag: string): void {
    const tags = new Set(this.criteria.tags || []);
    if (tags.has(tag)) {
      tags.delete(tag);
    } else {
      tags.add(tag);
    }
    this.criteria.tags = tags.size > 0 ? Array.from(tags) : undefined;
    this.applyFilter();
  }

  /**
   * Проверить, выбран ли тег
   */
  isTagSelected(tag: string): boolean {
    return this.criteria.tags?.includes(tag) || false;
  }

  /**
   * Обновить поисковый запрос
   */
  onSearchChange(): void {
    this.applyFilter();
  }

  /**
   * Применить фильтр
   */
  applyFilter(): void {
    this.isFiltering = this.hasActiveFilters();
    this.emitFilter();
  }

  /**
   * Сбросить все фильтры
   */
  clearFilters(): void {
    this.criteria = {};
    this.isFiltering = false;
    this.emitFilter();
  }

  /**
   * Применить пресет
   */
  applyPreset(preset: FilterPreset): void {
    this.criteria = { ...preset.criteria };
    this.isFiltering = this.hasActiveFilters();
    this.emitFilter();
  }

  /**
   * Сохранить текущий фильтр как пресет
   */
  savePreset(): void {
    if (!this.newPresetName.trim()) return;
    const preset = this.settingsService.addFilterPreset(
      this.newPresetName.trim(),
      JSON.parse(JSON.stringify(this.criteria))
    );
    this.presets = this.settingsService.getFilterPresets();
    this.newPresetName = '';
  }

  /**
   * Удалить пресет
   */
  deletePreset(preset: FilterPreset): void {
    this.settingsService.removeFilterPreset(preset.id);
    this.presets = this.settingsService.getFilterPresets();
  }

  /**
   * Проверить, есть ли активные фильтры
   */
  private hasActiveFilters(): boolean {
    return !!(
      this.criteria.status?.length ||
      this.criteria.priority?.length ||
      this.criteria.sphere?.length ||
      this.criteria.tags?.length ||
      this.criteria.search?.trim()
    );
  }

  /**
   * Эмитировать событие фильтрации
   */
  private emitFilter(): void {
    this.filterChanged.emit({ ...this.criteria });
  }
}