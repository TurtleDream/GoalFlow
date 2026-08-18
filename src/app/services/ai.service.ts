import { Injectable } from '@angular/core';
import { AIProvider, Settings } from '../models/settings.model';
import { SettingsService } from './settings.service';
import { TaskService } from './task.service';
import { Task } from '../models/task.model';

/**
 * Ответ AI-оценки задачи
 */
export interface AIEstimateResult {
  sphere: string;
  priority: 'low' | 'medium' | 'high';
  tags: string[];
  complexity: number; // 1-10
}

/**
 * Результат AI-декомпозиции
 */
export interface AIDecompositionResult {
  subtasks: string[];
}

/**
 * Отчёт AI
 */
export interface AIReportResult {
  text: string;
}

/**
 * Сервис AI-ассистента
 * Реализует унифицированный интерфейс для провайдеров:
 * OpenAI (ChatGPT), YandexGPT, GigaChat, DeepSeek
 *
 * Каждый провайдер реализует метод `sendRequest` с учётом своего API-формата.
 */
@Injectable({
  providedIn: 'root',
})
export class AIService {
  constructor(
    private settingsService: SettingsService,
    private taskService: TaskService
  ) {}

  /**
   * Проверить, доступен ли AI (включён и есть ключ)
   */
  isAvailable(): boolean {
    return this.settingsService.isAiAvailable();
  }

  /**
   * Оценка задачи: определяет сферу, приоритет, теги, сложность
   */
  async estimateTask(taskText: string): Promise<AIEstimateResult> {
    this.assertAvailable();
    const prompt = this.buildEstimatePrompt(taskText);
    const response = await this.sendChatRequest(prompt);
    return this.parseEstimateResponse(response);
  }

  /**
   * Декомпозиция задачи: предлагает список подзадач
   */
  async decomposeTask(taskText: string): Promise<AIDecompositionResult> {
    this.assertAvailable();
    const prompt = this.buildDecompositionPrompt(taskText);
    const response = await this.sendChatRequest(prompt);
    return this.parseDecompositionResponse(response);
  }

  /**
   * Генерация отчёта по завершённым задачам за период
   */
  async generateReport(startDate: Date, endDate: Date): Promise<AIReportResult> {
    this.assertAvailable();
    const completedTasks = this.getCompletedTasksInRange(startDate, endDate);
    const prompt = this.buildReportPrompt(completedTasks, startDate, endDate);
    const response = await this.sendChatRequest(prompt);
    return { text: response };
  }

  /**
   * Проверка доступности AI
   */
  private assertAvailable(): void {
    if (!this.isAvailable()) {
      throw new Error('AI не настроен. Введите API-ключ в настройках.');
    }
  }

  /**
   * Отправить чат-запрос через выбранного провайдера.
   * Возвращает текстовый ответ.
   */
  private async sendChatRequest(prompt: string): Promise<string> {
    const settings = this.settingsService.getSettings();
    switch (settings.apiProvider) {
      case 'openai':
        return this.sendOpenAIRequest(settings, prompt);
      case 'yandex':
        return this.sendYandexRequest(settings, prompt);
      case 'gigachat':
        return this.sendGigaChatRequest(settings, prompt);
      case 'deepseek':
        return this.sendDeepSeekRequest(settings, prompt);
      default:
        throw new Error('Неизвестный провайдер AI');
    }
  }

  // ==================== ПРОВАЙДЕРЫ ====================

  /**
   * Провайдер: OpenAI (ChatGPT)
   */
  private async sendOpenAIRequest(settings: Settings, prompt: string): Promise<string> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        max_tokens: 2000,
      }),
    });
    return this.handleResponse(response);
  }

  /**
   * Провайдер: YandexGPT
   */
  private async sendYandexRequest(settings: Settings, prompt: string): Promise<string> {
    // YandexGPT API (Folder ID используем как часть ключа — в данном случае просто отправляем ключ)
    const response = await fetch('https://llm.api.cloud.yandex.net/foundationModels/v1/completion', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Api-Key ${settings.apiKey}`,
      },
      body: JSON.stringify({
        modelUri: 'gpt://latest/yandexgpt-lite',
        completionOptions: {
          stream: false,
          temperature: 0.6,
          maxTokens: 2000,
        },
        messages: [
          { role: 'system', text: SYSTEM_PROMPT },
          { role: 'user', text: prompt },
        ],
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Ошибка YandexGPT API');
    }
    return data.result?.alternatives?.[0]?.message?.text ?? '';
  }

  /**
   * Провайдер: GigaChat
   * Требует OAuth-токен. Для простоты API-ключ считается готовым токеном.
   */
  private async sendGigaChatRequest(settings: Settings, prompt: string): Promise<string> {
    const response = await fetch('https://gigachat.devices.sberbank.ru/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: 'GigaChat-Max',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        max_tokens: 2000,
      }),
    });
    return this.handleResponse(response);
  }

  /**
   * Провайдер: DeepSeek
   */
  private async sendDeepSeekRequest(settings: Settings, prompt: string): Promise<string> {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        max_tokens: 2000,
      }),
    });
    return this.handleResponse(response);
  }

  /**
   * Обработка стандартного OpenAI-подобного ответа
   */
  private async handleResponse(response: Response): Promise<string> {
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Ошибка API');
    }
    return data.choices?.[0]?.message?.content ?? '';
  }

  // ==================== ПРОМПТЫ ====================

  /**
   * Промпт оценки задачи
   */
  private buildEstimatePrompt(taskText: string): string {
    return `
Задача: "${taskText}"

Определи для этой задачи:
1. Сферу жизни из списка: Работа, Спорт, Учеба, Личная жизнь, Творчество, Развлечения, Здоровье, Дом, Саморазвитие
2. Приоритет: low, medium, high
3. Теги (категории, от 1 до 3)
4. Оценку сложности от 1 до 10

Ответ строго в формате JSON:
{"sphere":"...","priority":"...","tags":["...","..."],"complexity":N}

Только JSON, без пояснений.
`;
  }

  /**
   * Промпт декомпозиции
   */
  private buildDecompositionPrompt(taskText: string): string {
    return `
Задача: "${taskText}"

Разбей эту задачу на подзадачи (от 3 до 7 шагов). Каждая подзадача должна быть конкретной и выполнимой.

Ответ строго в формате JSON:
{"subtasks":["Первый шаг","Второй шаг","Третий шаг"]}

Только JSON, без пояснений.
`;
  }

  /**
   * Промпт отчёта
   */
  private buildReportPrompt(tasks: Task[], startDate: Date, endDate: Date): string {
    const taskLines = tasks.map((t) => {
      const completed = t.completedAt ? new Date(t.completedAt).toLocaleDateString('ru-RU') : '';
      return `- ${t.title} (сфера: ${t.sphere}, время: ${t.timeSpent} мин, выполнено: ${completed})`;
    });

    // Группировка по сферам
    const spheresMap = new Map<string, number>();
    tasks.forEach((t) => {
      const current = spheresMap.get(t.sphere) ?? 0;
      spheresMap.set(t.sphere, current + 1);
    });
    const sphereSummary = Array.from(spheresMap.entries())
      .map(([sphere, count]) => `${sphere}: ${count} задач`)
      .join('; ');

    return `
Период: с ${startDate.toLocaleDateString('ru-RU')} по ${endDate.toLocaleDateString('ru-RU')}

Выполненные задачи:
${taskLines.join('\n') || 'Нет выполненных задач'}

Статистика по сферам: ${sphereSummary || 'Нет данных'}

Сформируй краткий текстовый отчёт о проделанной работе: что было сделано, 
какие сферы развивались, сколько времени потрачено суммарно. 
Отчёт должен быть дружелюбным, в игровом стиле (как отчёт о прогрессе эволюции).
`;
  }

  // ==================== ПАРСИНГ ====================

  /**
   * Разобрать ответ оценки задачи из JSON
   */
  private parseEstimateResponse(response: string): AIEstimateResult {
    try {
      // Извлечь JSON из ответа (AI может добавить обрамляющий текст)
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Не удалось извлечь JSON');
      const parsed = JSON.parse(jsonMatch[0]);

      // Валидация сферы
      const validSpheres = ['Работа', 'Спорт', 'Учеба', 'Личная жизнь', 'Творчество', 'Развлечения', 'Здоровье', 'Дом', 'Саморазвитие'];
      const sphere = validSpheres.includes(parsed.sphere) ? parsed.sphere : 'Работа';

      // Валидация приоритета
      const priority = ['low', 'medium', 'high'].includes(parsed.priority) ? parsed.priority : 'medium';

      return {
        sphere,
        priority: priority as 'low' | 'medium' | 'high',
        tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : [],
        complexity: Math.max(1, Math.min(10, Number(parsed.complexity) || 5)),
      };
    } catch (error) {
      console.error('Ошибка парсинга оценки:', error);
      throw new Error('Не удалось разобрать ответ AI');
    }
  }

  /**
   * Разобрать ответ декомпозиции из JSON
   */
  private parseDecompositionResponse(response: string): AIDecompositionResult {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Не удалось извлечь JSON');
      const parsed = JSON.parse(jsonMatch[0]);
      const subtasks = Array.isArray(parsed.subtasks)
        ? parsed.subtasks.map(String).filter((s: string) => s.trim().length > 0)
        : [];
      return { subtasks };
    } catch (error) {
      console.error('Ошибка парсинга декомпозиции:', error);
      throw new Error('Не удалось разобрать ответ AI');
    }
  }

  /**
   * Получить завершённые задачи за период
   */
  private getCompletedTasksInRange(startDate: Date, endDate: Date): Task[] {
    const allTasks = this.taskService.getTasks();
    return allTasks.filter((t) => {
      if (t.status !== 'done' || !t.completedAt) return false;
      const completed = new Date(t.completedAt);
      return completed >= startDate && completed <= endDate;
    });
  }
}

/**
 * Системный промпт для AI — задаёт поведение ассистента
 */
const SYSTEM_PROMPT = `
Ты — AI-ассистент приложения GoalFlow, таск-менеджера с игровой системой эволюции в стиле Spore.
Ты помогаешь пользователю оценивать задачи, декомпозировать их и формировать отчёты.

Правила:
- Отвечай строго на русском языке.
- Всё, что просят вернуть в JSON, возвращай строго в JSON без дополнительного текста.
- При оценке задачи: сфера жизни (Работа, Спорт, Учеба, Личная жизнь, Творчество, Развлечения, Здоровье, Дом, Саморазвитие), приоритет (low/medium/high), 1-3 тега, сложность 1-10.
- При декомпозиции: 3-7 конкретных выполнимых подзадач.
- При отчёте: дружелюбный игровой стиль, упомяни развитие сфер.
`;