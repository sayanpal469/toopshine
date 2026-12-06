/** Errors that are safe to show to the caller. Anything else becomes a generic 500. */
export class ApiError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.status = status;
    this.code = code ?? defaultCode(status);
    this.details = details;
  }
  static badRequest(m = 'Bad request', o) {
    return new ApiError(400, m, o);
  }
  static unauthorized(m = 'Please sign in', o) {
    return new ApiError(401, m, { code: 'UNAUTHORIZED', ...o });
  }
  static forbidden(m = 'You do not have access to this', o) {
    return new ApiError(403, m, o);
  }
  static notFound(m = 'Not found', o) {
    return new ApiError(404, m, o);
  }
  static conflict(m = 'Conflict', o) {
    return new ApiError(409, m, o);
  }
  static unavailable(m = 'Service unavailable', o) {
    return new ApiError(503, m, o);
  }
}

function defaultCode(s) {
  return { 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 413: 'TOO_LARGE', 422: 'VALIDATION_ERROR', 423: 'LOCKED', 429: 'RATE_LIMITED', 503: 'UNAVAILABLE' }[s] ?? 'ERROR';
}

/** Wrap async route handlers (Express 5 forwards rejections, this keeps intent explicit). */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
