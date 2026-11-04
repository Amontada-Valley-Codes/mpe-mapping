export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    public readonly publicMessage: string,
    public readonly safeDetails?: unknown,
  ) {
    super(publicMessage);

    this.name = 'AppError';

    Object.setPrototypeOf(this, new.target.prototype);
  }
}
