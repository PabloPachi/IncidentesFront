export interface AuthUser {
  readonly id: string | number;
  readonly fullUsername?: string;
  readonly email: string;
  readonly role: string;
  readonly menu: string[] | string;
}

export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}

export class SessionVerificationError extends Error {
  constructor() {
    super('No se pudo confirmar tu sesión. Vuelve a iniciar sesión. Si el problema continúa, contacta al equipo de soporte.');
    this.name = 'SessionVerificationError';
  }
}


export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_ALREADY_REGISTERED'
  | 'UNKNOWN';

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}
