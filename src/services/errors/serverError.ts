import BaseError from './baseError.ts';

/**
 * server error
 *
 * Handling when server errors occur
 */
class ServerError extends BaseError {
  constructor(message: string = 'Server error occurs') {
    super(message);
    this.name = 'ServerError';

    // Set the prototype explicitly.
    Object.setPrototypeOf(this, ServerError.prototype);
  }
}

export default ServerError;
