/**
 * common base error
 */
class BaseError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = 'BaseError';

    // Set the prototype explicitly.
    Object.setPrototypeOf(this, BaseError.prototype);
  }
}

export default BaseError;
