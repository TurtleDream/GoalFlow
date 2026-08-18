import { Injectable } from '@angular/core';

/**
 * Сервис-обёртка для работы с localStorage
 * Обеспечивает сохранение и загрузку данных с защитой от ошибок
 */
@Injectable({
  providedIn: 'root',
})
export class StorageService {
  private readonly storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null;

  /**
   * Получить данные из localStorage с десериализацией
   * @param key ключ
   * @param defaultValue значение по умолчанию, если ключ не найден
   */
  get<T>(key: string, defaultValue: T): T {
    try {
      const raw = this.storage?.getItem(key);
      if (raw === null || raw === undefined) {
        return defaultValue;
      }
      return JSON.parse(raw) as T;
    } catch (error) {
      console.error(`Ошибка чтения localStorage key=${key}`, error);
      return defaultValue;
    }
  }

  /**
   * Сохранить данные в localStorage с сериализацией
   * @param key ключ
   * @param value значение
   */
  set<T>(key: string, value: T): void {
    try {
      this.storage?.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Ошибка записи localStorage key=${key}`, error);
    }
  }

  /**
   * Удалить данные из localStorage
   * @param key ключ
   */
  remove(key: string): void {
    try {
      this.storage?.removeItem(key);
    } catch (error) {
      console.error(`Ошибка удаления localStorage key=${key}`, error);
    }
  }

  /**
   * Очистить всё localStorage
   */
  clear(): void {
    try {
      this.storage?.clear();
    } catch (error) {
      console.error('Ошибка очистки localStorage', error);
    }
  }
}