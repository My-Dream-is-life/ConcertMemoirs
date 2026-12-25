import BaseError from './baseError.ts';

/**
 * network error
 *
 * Handling when there is offline or network errors
 */
class NetworkError extends BaseError {
  constructor(message: string = 'Network error occurs') {
    super(message);
    this.name = 'NetworkError';

    // Set the prototype explicitly.
    Object.setPrototypeOf(this, NetworkError.prototype);
  }
}

export default NetworkError;
