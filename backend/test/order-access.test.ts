import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RoleName, UserStatus } from '@prisma/client';
import { assertOrderAccess } from '../src/modules/orders/order-access';

const actor = {
  id: 'user-123',
  roleId: 4,
  role: RoleName.CUSTOMER,
  email: 'user@example.com',
  name: 'User',
  phone: null,
  status: UserStatus.ACTIVE,
  pointBalance: 0,
};

test('order access allows owner or a valid access token', () => {
  const order = {
    userId: 'user-123',
    accessToken: 'token-1234567890',
  };

  assert.doesNotThrow(() => assertOrderAccess(order, actor));
  assert.doesNotThrow(() =>
    assertOrderAccess(order, undefined, 'token-1234567890'),
  );
});

test('order access rejects different users and invalid tokens', () => {
  const order = {
    userId: 'user-123',
    accessToken: 'token-1234567890',
  };

  assert.throws(
    () => assertOrderAccess(order, { ...actor, id: 'user-456' }),
    (error: unknown) => {
      const err = error as { code?: string };
      return err.code === 'ORDER_ACCESS_DENIED';
    },
  );

  assert.throws(
    () => assertOrderAccess(order, undefined, 'wrong-token'),
    (error: unknown) => {
      const err = error as { code?: string };
      return err.code === 'ORDER_ACCESS_DENIED';
    },
  );
});
