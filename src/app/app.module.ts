import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { AppComponent } from './app.component';

// Импорт компонентов
import { TaskListComponent } from './components/task-list/task-list.component';
import { TaskFormComponent } from './components/task-form/task-form.component';
import { EvolutionComponent } from './components/evolution/evolution.component';
import { QuestLogComponent } from './components/quest-log/quest-log.component';
import { FiltersComponent } from './components/filters/filters.component';
import { AiAssistantComponent } from './components/ai-assistant/ai-assistant.component';
import { SettingsComponent } from './components/settings/settings.component';
import { PomodoroTimerComponent } from './components/pomodoro-timer/pomodoro-timer.component';

@NgModule({
  declarations: [
    AppComponent,
    TaskListComponent,
    TaskFormComponent,
    EvolutionComponent,
    QuestLogComponent,
    FiltersComponent,
    AiAssistantComponent,
    SettingsComponent,
    PomodoroTimerComponent,
  ],
  imports: [
    BrowserModule,
    CommonModule,
    FormsModule,
  ],
  providers: [],
  bootstrap: [AppComponent],
})
export class AppModule {}