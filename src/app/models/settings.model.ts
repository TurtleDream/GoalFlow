/**
 * Модели настроек и фильтров
 */
import { TaskPriority, TaskStatus } from './task.model';

/**
 * Пресет фильтра — сохранённый набор критериев фильтрации
 */
export interface FilterPreset {
  id: string;
  name: string;
  criteria: FilterCriteria;
}

/**
 * Критерии фильтрации задач
 */
export interface FilterCriteria {
  status?: TaskStatus[];
  priority?: TaskPriority[];
  sphere?: string[];
  tags?: string[];
  search?: string;
}

/**
 * Провайдеры AI
 */
export type AIProvider = 'openai' | 'yandex' | 'gigachat' | 'deepseek';

/**
 * Настройки приложения
 */
export interface Settings {
  apiProvider: AIProvider;
  apiKey: string;
  aiEnabled: boolean;
  customFilters: FilterPreset[];
}