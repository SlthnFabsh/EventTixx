export const ok = (res, data, message = 'OK', status = 200) => {
    const body = { success: true, data, message };
    res.status(status).json(body);
};
export const fail = (res, code, message, status = 400, details) => {
    const body = {
        success: false,
        error: { code, message, ...(details === undefined ? {} : { details }) },
    };
    res.status(status).json(body);
};
