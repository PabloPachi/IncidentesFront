import { HttpErrorResponse } from '@angular/common/http';

export function apiError(error: unknown, context?: 'login'): string {
  if (error instanceof Error && error.message === 'different-ticket') return 'El registro pertenece a otro ticket.';
  if (!(error instanceof HttpErrorResponse)) return 'No se pudo completar la operación.';
  if (error.status === 0 || error.status === 408 || error.status === 504) return 'No pudimos confirmar el resultado de la operación. Revisa tu conexión y actualiza la información antes de volver a intentarlo.';
  if (error.status === 401 && context === 'login') return 'El correo o la contraseña no son correctos. Revisa tus datos e intenta nuevamente.';
  if (error.status === 401) return 'La sesión venció. Inicia sesión nuevamente.';
  if (error.status === 403) return 'Tu cuenta no tiene permiso para realizar esta operación.';
  if (error.status === 404) return 'No se encontró el registro solicitado.';
  if (error.status === 429) return 'Se han realizado demasiados intentos. Espera unos minutos antes de volver a intentarlo.';
  if (error.status >= 500) return 'El servicio no pudo completar la solicitud. Consulta el estado de la operación antes de reintentar. Si el problema continúa, contacta al equipo de soporte.';
  const body = error.error;
  if (body?.errors && typeof body.errors === 'object') {
    return Object.values(body.errors).flat().filter(value => typeof value === 'string').join(' ') || 'Revisa los campos del formulario e intenta nuevamente.';
  }
  if (typeof body?.detail === 'string') return body.detail;
  if (typeof body?.message === 'string') return body.message;
  if (error.status === 409) return 'La información cambió o la operación no está disponible en el estado actual. Actualiza el registro y revisa los cambios antes de continuar.';
  return 'No se pudo completar la operación. Intenta nuevamente.';
}

