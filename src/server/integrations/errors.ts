export type IntegrationErrorKind =
  'NOT_CONFIGURED' | 'NOT_CONNECTED' | 'AUTH_REVOKED' | 'REJECTED' | 'UNAVAILABLE';

// Messages are written for the teacher and never contain tokens or secrets.
export class IntegrationError extends Error {
  constructor(
    public readonly kind: IntegrationErrorKind,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'IntegrationError';
  }
}
