export type Role = 'admin' | 'supervisor' | 'collector';

export interface User {
  id: string;
  name: string;
  role: Role;
  enterprise_id: string;
}
export interface Session {
  user: User;
  access_token: string;
  refresh_token: string;
}

// MOCK: replace the body with POST /api/v1/auth/login once the backend is up
export async function login(phone: string, password: string): Promise<Session> {
  const users: Record<string, User> = {
    '1111': { id: 'u-admin', name: 'Admin', role: 'admin', enterprise_id: 'dev-enterprise' },
    '2222': { id: 'u-sup', name: 'Supervisor', role: 'supervisor', enterprise_id: 'dev-enterprise' },
    '3333': { id: 'u-col', name: 'Collector', role: 'collector', enterprise_id: 'dev-enterprise' },
  };
  const user = users[phone];
  if (!user || password !== 'demo') throw new Error('Wrong phone or password');
  return { user, access_token: 'mock', refresh_token: 'mock' };
}