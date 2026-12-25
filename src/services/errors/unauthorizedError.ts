import BaseError from './baseError.ts';

/**
 * unauthorized error
 *
 * Handling when unauthorized errors occur
 */
class UnauthorizedError extends BaseError {
  constructor(message: string = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';

    // Set the prototype explicitly.
    Object.setPrototypeOf(this, UnauthorizedError.prototype);
  }
}

export default UnauthorizedError;
