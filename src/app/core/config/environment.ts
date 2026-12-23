import { InjectionToken } from '@angular/core';
import { AppConfigModel } from './app-config.model';

// Único lugar con URLs hardcodeadas. Todo servicio HTTP inyecta este token.
// SRP: configuración separada de la lógica de petición.
export const APP_CONFIG = new InjectionToken<AppConfigModel>('APP_CONFIG');

export const appConfigValues: AppConfigModel = {
  apiBaseUrl: 'http://localhost:5272/api',
  authLoginPath: 'http://localhost:5130/api/auth/login',
  ticketsPath: 'http://localhost:5272/api/tickets',
  knowledgePath: 'http://localhost:5278/api/knowledge',
  evidencePath: 'http://localhost:5214/api/evidence',
};
