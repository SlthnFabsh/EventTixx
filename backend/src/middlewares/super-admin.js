import { RoleName } from '@prisma/client';
import { AppError } from '../utils/app-error.js';
export const requireSuperAdmin = (req, _res, next) => {
    if (req.user?.role !== RoleName.SUPER_ADMIN) {
        next(new AppError('FORBIDDEN', 'Endpoint ini hanya tersedia untuk Super Admin', 403));
        return;
    }
    next();
};
