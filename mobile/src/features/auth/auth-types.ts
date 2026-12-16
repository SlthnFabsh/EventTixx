export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  roleId: number;
  status: string;
  pointBalance: number;
  emailVerifiedAt: string | null;
  createdAt: string;
};

export type AuthSessionResponse = {
  user: AuthUser;
  permissions: string[];
  accessToken: string;
  refreshToken: string;
};

export type MeResponse = {
  user: AuthUser;
  permissions: string[];
  organizer: {
    id: string;
    name: string;
    slug: string;
    status: string;
    memberRole: string;
  } | null;
};
