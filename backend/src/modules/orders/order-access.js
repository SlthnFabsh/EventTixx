import crypto from 'node:crypto';
import { AppError } from '../../utils/app-error.js';
const isValidAccessToken = (expected, actual) => {
    if (!actual)
        return false;
    const expectedBuffer = Buffer.from(expected);
    const actualBuffer = Buffer.from(actual);
    return (expectedBuffer.length === actualBuffer.length &&
        crypto.timingSafeEqual(expectedBuffer, actualBuffer));
};
export const assertOrderAccess = (order, actor, accessToken) => {
    if (actor?.id === order.userId ||
        isValidAccessToken(order.accessToken, accessToken)) {
        return;
    }
    throw new AppError('ORDER_ACCESS_DENIED', 'Anda tidak memiliki akses ke order ini', 403);
};
