import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { AIProvider, FilterPreset, Settings } from '../models/settings.model';
import { StorageService } from './storage.service';

/**
 * Настройки по умолчанию
 */
const DEFAULT_SETTINGS: Settings = {
  apiProvider: 'openai',
  apiKey: '',
  aiEnabled: false,
  customFilters: [],
};

/**
 * Сервис настроек
 * Хранит настройки, API-ключ, пресеты фильтров в localStorage
 */
@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  private readonly STORAGE_KEY = 'goalflow_settings';

  private settingsSubject = new BehaviorSubject<Settings>(DEFAULT_SETTINGS);

  /** Observable настроек */
  settings$: Observable<Settings> = this.settingsSubject.asObservable();

  constructor(private storage: StorageService) {
    this.loadSettings();
  }

  /**
   * Загрузить настройки из localStorage
   */
  private loadSettings(): void {
    const stored = this.storage.get<Settings>(this.STORAGE_KEY, DEFAULT_SETTINGS);
    const merged = { ...DEFAULT_SETTINGS, ...stored };
    // Убедимся, что customFilters существует
    merged.customFilters = stored.customFilters ?? [];
    this.settingsSubject.next(merged);
  }

  /**
   * Сохранить настройки
   */
  private saveSettings(settings: Settings): void {
    this.storage.set(this.STORAGE_KEY, settings);
    this.settingsSubject.next(settings);
  }

  /**
   * Получить текущие настройки
   */
  getSettings(): Settings {
    return { ...this.settingsSubject.getValue() };
  }

  /**
   * Обновить настройки частично
   */
  updateSettings(changes: Partial<Settings>): void {
    const current = this.getSettings();
    const updated = { ...current, ...changes };
    this.saveSettings(updated);
  }

  /**
   * Проверить, включён ли AI и введён ли ключ
   */
  isAiAvailable(): boolean {
    const settings = this.getSettings();
    return settings.aiEnabled && !!settings.apiKey.trim();
  }

  /**
   * Добавить пресет фильтра
   */
  addFilterPreset(name: string, criteria: FilterPreset['criteria']): FilterPreset {
    const settings = this.getSettings();
    const preset: FilterPreset = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`,
      name,
      criteria,
    };
    settings.customFilters = [...(settings.customFilters || []), preset];
    this.saveSettings(settings);
    return preset;
  }

  /**
   * Удалить пресет фильтра
   */
  removeFilterPreset(id: string): void {
    const settings = this.getSettings();
    settings.customFilters = (settings.customFilters || []).filter((f) => f.id !== id);
    this.saveSettings(settings);
  }

  /**
   * Получить все пресеты фильтров
   */
  getFilterPresets(): FilterPreset[] {
    return this.getSettings().customFilters || [];
  }

  /**
   * Обновить API-ключ
   */
  setApiKey(key: string): void {
    this.updateSettings({ apiKey: key });
  }

  /**
   * Обновить провайдера AI
   */
  setProvider(provider: AIProvider): void {
    this.updateSettings({ apiProvider: provider });
  }

  /**
   * Включить/выключить AI
   */
  setAiEnabled(enabled: boolean): void {
    this.updateSettings({ aiEnabled: enabled });
  }
}