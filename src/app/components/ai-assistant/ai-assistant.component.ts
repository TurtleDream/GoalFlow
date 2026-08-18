import { Component, OnInit } from '@angular/core';
import { AIEstimateResult, AIDecompositionResult, AIReportResult, AIService } from '../../services/ai.service';
import { SettingsService } from '../../services/settings.service';
import { TaskService } from '../../services/task.service';
import { SPHERES } from '../../models/evolution.model';

/**
 * Компонент AI-ассистента
 * Функции: оценка задачи, декомпозиция, генерация отчёта
 */
@Component({
  selector: 'app-ai-assistant',
  templateUrl: './ai-assistant.component.html',
  styleUrls: ['./ai-assistant.component.scss'],
})
export class AiAssistantComponent implements OnInit {
  /** Вкладка AI-функций */
  activeSection: 'estimate' | 'decompose' | 'report' = 'estimate';

  /** Текст задачи для оценки */
  estimateText = '';

  /** Результат оценки */
  estimateResult: AIEstimateResult | null = null;

  /** Текст задачи для декомпозиции */
  decomposeText = '';

  /** Результат декомпозиции */
  decomposeResult: AIDecompositionResult | null = null;

  /** Дата начала отчёта */
  reportStartDate = '';
  /** Дата конца отчёта */
  reportEndDate = '';

  /** Результат отчёта */
  reportResult: AIReportResult | null = null;

  /** Флаг загрузки */
  isLoading = false;

  /** Сообщение об ошибке */
  errorMessage = '';

  /** Информация о доступности AI */
  aiAvailable = false;

  /** Сферы для применения оценки */
  spheres = SPHERES;

  constructor(
    private aiService: AIService,
    private settingsService: SettingsService,
    private taskService: TaskService
  ) {}

  ngOnInit(): void {
    this.aiAvailable = this.aiService.isAvailable();
    // Устанавливаем дату отчёта по умолчанию (текущая неделя)
    const today = new Date();
    const day = (today.getDay() + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - day);
    this.reportStartDate = monday.toISOString().substring(0, 10);
    this.reportEndDate = today.toISOString().substring(0, 10);
  }

  /**
   * Переключить секцию
   */
  switchSection(section: 'estimate' | 'decompose' | 'report'): void {
    this.activeSection = section;
    this.errorMessage = '';
  }

  /**
   * Оценить задачу через AI
   */
  async estimateTask(): Promise<void> {
    if (!this.estimateText.trim()) return;
    this.isLoading = true;
    this.errorMessage = '';
    try {
      this.estimateResult = await this.aiService.estimateTask(this.estimateText);
    } catch (error) {
      this.errorMessage = (error as Error).message;
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Применить результат оценки к задаче
   * Создаёт новую задачу с полученными параметрами
   */
  applyEstimate(): void {
    if (!this.estimateResult) return;
    this.taskService.addTask({
      title: this.estimateText.trim(),
      sphere: this.estimateResult.sphere,
      priority: this.estimateResult.priority,
      tags: this.estimateResult.tags,
      status: 'todo',
      timeSpent: 0,
      description: `Сложность: ${this.estimateResult.complexity}/10`,
    });
    this.estimateResult = null;
    this.estimateText = '';
  }

  /**
   * Декомпозировать задачу через AI
   */
  async decomposeTask(): Promise<void> {
    if (!this.decomposeText.trim()) return;
    this.isLoading = true;
    this.errorMessage = '';
    try {
      this.decomposeResult = await this.aiService.decomposeTask(this.decomposeText);
    } catch (error) {
      this.errorMessage = (error as Error).message;
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Применить декомпозицию — создать родительскую задачу и подзадачи
   */
  applyDecomposition(): void {
    if (!this.decomposeResult || this.decomposeResult.subtasks.length === 0) return;

    // Создаём родительскую задачу
    const parent = this.taskService.addTask({
      title: this.decomposeText.trim(),
      sphere: 'Работа',
      priority: 'medium',
      tags: [],
      status: 'todo',
      timeSpent: 0,
    });

    // Создаём подзадачи
    this.decomposeResult.subtasks.forEach((subtitle) => {
      this.taskService.addTask({
        title: subtitle,
        sphere: 'Работа',
        priority: 'medium',
        tags: [],
        status: 'todo',
        timeSpent: 0,
        parentId: parent.id,
      });
    });

    this.decomposeResult = null;
    this.decomposeText = '';
  }

  /**
   * Сгенерировать отчёт
   */
  async generateReport(): Promise<void> {
    if (!this.reportStartDate || !this.reportEndDate) return;
    this.isLoading = true;
    this.errorMessage = '';
    try {
      const start = new Date(this.reportStartDate + 'T00:00:00');
      const end = new Date(this.reportEndDate + 'T23:59:59');
      this.reportResult = await this.aiService.generateReport(start, end);
    } catch (error) {
      this.errorMessage = (error as Error).message;
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * AI не доступен — показать сообщение
   */
  showAiNotice(): boolean {
    return !this.aiAvailable;
  }
}