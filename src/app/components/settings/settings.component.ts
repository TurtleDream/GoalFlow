import { Component, OnInit } from '@angular/core';
import { Settings } from '../../models/settings.model';
import { AIProvider } from '../../models/settings.model';
import { SettingsService } from '../../services/settings.service';
import { ExportImportService } from '../../services/export-import.service';

/**
 * Компонент настроек
 * Настройка AI-провайдера, API-ключа, экспорт/импорт данных
 */
@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss'],
})
export class SettingsComponent implements OnInit {
  /** Настройки */
  settings: Settings = {
    apiProvider: 'openai',
    apiKey: '',
    aiEnabled: false,
    customFilters: [],
  };

  /** Флаг ввода API-ключа (показать/скрыть) */
  showKey = false;

  /** Текст импорта JSON */
  importJsonText = '';

  /** Текст импорта Markdown */
  importMdText = '';

  /** Сообщение о результате */
  message = '';

  /** Тип сообщения (success/error) */
  messageType: 'success' | 'error' = 'success';

  constructor(
    private settingsService: SettingsService,
    private exportImportService: ExportImportService
  ) {}

  ngOnInit(): void {
    this.settings = this.settingsService.getSettings();
  }

  /**
   * Переключить флаг AI
   */
  toggleAiEnabled(): void {
    this.settingsService.setAiEnabled(!this.settings.aiEnabled);
    this.settings = this.settingsService.getSettings();
  }

  /**
   * Обновить провайдера AI
   */
  onProviderChange(provider: AIProvider): void {
    this.settingsService.setProvider(provider);
    this.settings = this.settingsService.getSettings();
  }

  /**
   * Обновить API-ключ
   */
  saveApiKey(): void {
    this.settingsService.setApiKey(this.settings.apiKey);
    this.settings = this.settingsService.getSettings();
    this.showMessage('API-ключ сохранён!', 'success');
  }

  /**
   * Экспорт данных в JSON
   */
  exportJson(): void {
    this.exportImportService.exportJson();
    this.showMessage('Данные экспортированы в JSON!', 'success');
  }

  /**
   * Экспорт задач в Markdown
   */
  exportMarkdown(): void {
    this.exportImportService.exportMarkdown();
    this.showMessage('Задачи экспортированы в Markdown!', 'success');
  }

  /**
   * Импорт из JSON
   */
  importJson(): void {
    try {
      const result = this.exportImportService.importJson(this.importJsonText);
      this.showMessage(`Импортировано задач: ${result.tasksImported}!`, 'success');
      this.importJsonText = '';
    } catch (error) {
      this.showMessage((error as Error).message, 'error');
    }
  }

  /**
   * Импорт из Markdown
   */
  importMarkdown(): void {
    try {
      const result = this.exportImportService.importMarkdown(this.importMdText);
      this.showMessage(`Импортировано задач: ${result.tasksImported}!`, 'success');
      this.importMdText = '';
    } catch (error) {
      this.showMessage((error as Error).message, 'error');
    }
  }

  /**
   * Показать сообщение
   */
  private showMessage(text: string, type: 'success' | 'error'): void {
    this.message = text;
    this.messageType = type;
    // Автоматически скрыть через 5 секунд
    setTimeout(() => {
      this.message = '';
    }, 5000);
  }
}