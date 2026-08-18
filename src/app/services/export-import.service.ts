import { Injectable } from '@angular/core';
import { Task } from '../models/task.model';
import { EvolutionState } from '../models/evolution.model';
import { Settings } from '../models/settings.model';
import { TaskService } from './task.service';
import { EvolutionService } from './evolution.service';
import { SettingsService } from './settings.service';

/**
 * Сервис экспорта/импорта данных
 * Поддерживает:
 * - Экспорт всех данных в JSON
 * - Экспорт задач в Markdown (с иерархией)
 * - Импорт из JSON
 * - Импорт из Markdown (парсинг простого списка)
 */
@Injectable({
  providedIn: 'root',
})
export class ExportImportService {
  constructor(
    private taskService: TaskService,
    private evolutionService: EvolutionService,
    private settingsService: SettingsService
  ) {}

  /**
   * Собрать все данные для экспорта
   */
  buildExportData(): {
    exportedAt: string;
    version: number;
    tasks: Task[];
    evolution: EvolutionState;
    settings: Settings;
  } {
    return {
      exportedAt: new Date().toISOString(),
      version: 1,
      tasks: this.taskService.getTasks(),
      evolution: this.evolutionService.getState(),
      settings: this.settingsService.getSettings(),
    };
  }

  /**
   * Экспорт всех данных в JSON файл
   */
  exportJson(): void {
    const data = this.buildExportData();
    const json = JSON.stringify(data, null, 2);
    this.downloadFile('goalflow-data.json', json, 'application/json');
  }

  /**
   * Экспорт задач в Markdown файл с иерархией
   */
  exportMarkdown(): void {
    const md = this.buildMarkdown();
    this.downloadFile('goalflow-tasks.md', md, 'text/markdown');
  }

  /**
   * Построить Markdown текст с иерархией задач
   */
  buildMarkdown(): string {
    const rootTasks = this.taskService.getRootTasks();
    const lines: string[] = ['# GoalFlow Задачи', ''];

    const renderTask = (task: Task, depth: number): void => {
      const indent = '  '.repeat(depth);
      const statusIcon = task.status === 'done' ? '[x]' : '[ ]';
      const priority = `**${this.priorityLabel(task.priority)}**`;
      const sphere = task.sphere ? ` *${task.sphere}*` : '';
      const timeText = task.timeSpent > 0 ? ` (${task.timeSpent} мин)` : '';
      const tags = task.tags.length > 0 ? ` #${task.tags.join(' #')}` : '';
      const deadline = task.deadline ? ` ⏰ ${new Date(task.deadline).toLocaleDateString('ru-RU')}` : '';

      lines.push(`${indent}- ${statusIcon} ${task.title}${priority}${sphere}${timeText}${tags}${deadline}`);
      if (task.description) {
        lines.push(`${indent}  > ${task.description.replace(/\n/g, '\n  > ')}`);
      }

      // Рекурсивно вывести подзадачи
      const subtasks = this.taskService.getSubtasks(task.id);
      subtasks
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .forEach((sub) => renderTask(sub, depth + 1));
    };

    rootTasks
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .forEach((task) => renderTask(task, 0));

    return lines.join('\n');
  }

  /**
   * Импорт из JSON строки
   */
  importJson(jsonString: string): { tasksImported: number } {
    try {
      const data = JSON.parse(jsonString);

      if (!data || typeof data !== 'object') {
        throw new Error('Некорректный JSON: ожидается объект');
      }

      // Импорт задач
      if (Array.isArray(data.tasks)) {
        data.tasks.forEach((task: Task) => {
          if (task.id && task.title) {
            // Проверяем, есть ли уже такая задача
            const existing = this.taskService.getTaskById(task.id);
            if (existing) {
              // Обновляем существующую
              this.taskService.updateTask(task.id, task);
            } else {
              // Добавляем новую с сохранением ID
              this.taskService.addTaskWithId(task);
            }
          }
        });
      }

      // Импорт эволюции
      if (data.evolution && typeof data.evolution === 'object') {
        this.evolutionService.importState(data.evolution);
      }

      // Импорт настроек (без замены существующих фильтров)
      if (data.settings && typeof data.settings === 'object') {
        const currentSettings = this.settingsService.getSettings();
        const mergedSettings: Settings = {
          ...currentSettings,
          ...data.settings,
          customFilters: [
            ...(currentSettings.customFilters || []),
            ...((data.settings.customFilters || []) as any[]).filter(
              (f: any) => !currentSettings.customFilters.some((cf) => cf.id === f.id)
            ),
          ],
        };
        this.settingsService.updateSettings(mergedSettings);
      }

      return { tasksImported: Array.isArray(data.tasks) ? data.tasks.length : 0 };
    } catch (error) {
      console.error('Ошибка импорта JSON:', error);
      throw new Error('Не удалось импортировать JSON: ' + (error as Error).message);
    }
  }

  /**
   * Импорт из Markdown строки.
   * Парсит простой список задач: строки с "- " и отступами для подзадач
   */
  importMarkdown(mdString: string): { tasksImported: number } {
    const lines = mdString.split('\n');
    const tasks = new Map<string, string[]>();
    let currentTaskTitle = '';
    let importedCount = 0;

    for (const line of lines) {
      const trimmed = line.trim();

      // Пропускаем заголовки и пустые строки
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) {
        continue;
      }

      // Распознаём строку задачи: начинается с "- "
      const taskMatch = trimmed.match(/^-\s+\[([ x])\]\s+(.*)$/) || trimmed.match(/^-\s+(.*)$/);
      if (taskMatch) {
        const title = taskMatch[2] || taskMatch[1];
        if (!title.trim()) continue;
        currentTaskTitle = title.trim();
        tasks.set(currentTaskTitle, []);
        importedCount++;
      }
    }

    // Создаём задачи из распознанных заголовков
    // Внимание: иерархия в данном импорте упрощена —
    // парсим отступы, чтобы определить родитель-ребёнка
    const stack: { title: string; indent: number; id: string }[] = [];
    const newTasks: { title: string; parentId?: string }[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) continue;

      const indent = line.search(/\S/);
      const taskMatch = trimmed.match(/^-\s+\[([ x])\]\s+(.*)$/) || trimmed.match(/^-\s+(.*)$/);
      if (!taskMatch) continue;

      const title = (taskMatch[2] || taskMatch[1]).trim();
      if (!title) continue;

      // Удаляем markdown-разметку из заголовка
      const cleanTitle = title
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      // Определяем родителя по отступу
      while (stack.length > 0 && indent <= stack[stack.length - 1].indent) {
        stack.pop();
      }
      const parent = stack.length > 0 ? stack[stack.length - 1] : null;

      newTasks.push({
        title: cleanTitle,
        parentId: parent?.id,
      });

      // Создаём реальную задачу сейчас, чтобы получить ID для подзадач
      const created = this.taskService.addTask({
        title: cleanTitle,
        status: 'todo',
        priority: 'medium',
        tags: [],
        sphere: 'Работа',
        timeSpent: 0,
        parentId: parent?.id,
        description: '',
      });
      stack.push({ title: cleanTitle, indent, id: created.id });
    }

    return { tasksImported: newTasks.length };
  }

  /**
   * Скачать файл через Blob
   */
  private downloadFile(filename: string, content: string, mimeType: string): void {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Русское название приоритета
   */
  private priorityLabel(priority: Task['priority']): string {
    const map: Record<Task['priority'], string> = {
      low: 'низкий',
      medium: 'средний',
      high: 'высокий',
    };
    return map[priority] || 'средний';
  }
}