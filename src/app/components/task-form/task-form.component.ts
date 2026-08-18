import { Component, OnInit } from '@angular/core';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';

/**
 * Компонент формы создания задачи
 */
@Component({
  selector: 'app-task-form',
  templateUrl: './task-form.component.html',
  styleUrls: ['./task-form.component.scss'],
})
export class TaskFormComponent implements OnInit {
  /** Форма */
  form = {
    title: '',
    description: '',
    status: 'todo' as Task['status'],
    priority: 'medium' as Task['priority'],
    deadline: '',
    sphere: 'Работа',
    tagsInput: '',
    parentId: '',
  };

  /** Допустимые сферы */
  spheres: string[] = ['Работа', 'Спорт', 'Учеба', 'Личная жизнь', 'Творчество', 'Развлечения', 'Здоровье', 'Дом', 'Саморазвитие'];

  /** Все задачи для выбора родителя */
  tasks: Task[] = [];

  constructor(private taskService: TaskService) {}

  ngOnInit(): void {
    this.taskService.tasks$.subscribe((tasks: Task[]) => {
      this.tasks = tasks;
    });
  }

  /**
   * Создать задачу
   */
  createTask(): void {
    if (!this.form.title.trim()) return;

    const tags = this.parseTags(this.form.tagsInput);

    this.taskService.addTask({
      title: this.form.title.trim(),
      description: this.form.description.trim() || undefined,
      status: this.form.status,
      priority: this.form.priority,
      deadline: this.form.deadline ? new Date(this.form.deadline + 'T12:00:00').toISOString() : undefined,
      sphere: this.form.sphere,
      tags,
      parentId: this.form.parentId || undefined,
      timeSpent: 0,
    });

    // Сброс формы
    this.form = {
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      deadline: '',
      sphere: 'Работа',
      tagsInput: '',
      parentId: '',
    };
  }

  /**
   * Разбить строку тегов на массив
   */
  private parseTags(input: string): string[] {
    return input
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
  }

  /**
   * Получить задачи, которые могут быть родителями
   */
  getPotentialParents(): Task[] {
    return this.tasks;
  }
}