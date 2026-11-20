/** Meneruskan error dari handler async ke Express error handler. */
export const asyncHandler = (handler) => {
    return (req, res, next) => {
        void Promise.resolve(handler(req, res, next)).catch(next);
    };
};
