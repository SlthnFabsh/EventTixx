export class AppError extends Error {
    code;
    httpStatus;
    details;
    constructor(code, message, httpStatus = 400, details) {
        super(message);
        this.name = 'AppError';
        this.code = code;
        this.httpStatus = httpStatus;
        this.details = details;
        Error.captureStackTrace?.(this, AppError);
    }
}
