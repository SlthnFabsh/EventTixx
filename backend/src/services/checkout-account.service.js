import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { RoleName } from '@prisma/client';
import { encryptCredential } from '../lib/credential-cipher.js';
import { AppError } from '../utils/app-error.js';

export const provisionPaidGuestAccount = async (tx, order, encryptionSecret) => {
    if (order.userId) {
        return order;
    }

    const customerRole = await tx.role.findUnique({
        where: { name: RoleName.CUSTOMER },
        select: { id: true },
    });
    if (!customerRole) {
        throw new AppError('SERVER_ERROR', 'Role CUSTOMER belum ter-seed', 500);
    }

    const password = crypto.randomBytes(24).toString('base64url');
    const passwordHash = await bcrypt.hash(password, 12);
    const userId = crypto.randomUUID();
    const now = new Date();
    const insertedUsers = await tx.$queryRaw`
      INSERT INTO "users" (
        "id", "roleId", "name", "email", "phone", "passwordHash", "createdAt", "updatedAt"
      )
      VALUES (
        ${userId}, ${customerRole.id}, ${order.buyerName}, ${order.buyerEmail},
        ${order.buyerPhone}, ${passwordHash}, ${now}, ${now}
      )
      ON CONFLICT ("email") DO NOTHING
      RETURNING "id"
    `;

    if (insertedUsers.length === 0) {
        return order;
    }

    await tx.order.update({
        where: { id: order.id },
        data: { userId },
    });
    await tx.$executeRaw`
      INSERT INTO "pending_account_credentials" ("id", "orderId", "encryptedPassword")
      VALUES (
        ${crypto.randomUUID()}, ${order.id}, ${encryptCredential(password, encryptionSecret)}
      )
    `;

    return { ...order, userId };
};
