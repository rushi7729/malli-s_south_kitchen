import { ChefSession, CustomerSession } from '../types';

export interface ChefStatusResponse {
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
  username: string | null;
  displayName: string | null;
}

async function readAuthJson(res: Response, fallbackError: string): Promise<Record<string, unknown>> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Username sign-in is unavailable on static hosting. Please use "Continue with Google" or open the full live app link.',
    );
  }
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    const parsed = text ? JSON.parse(text) : {};
    if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
  } catch {
    throw new Error(fallbackError);
  }
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : fallbackError);
  }
  return data;
}

export async function getChefStatus(token?: string | null): Promise<ChefStatusResponse> {
  const res = await fetch('/api/auth/chef/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const data = await readAuthJson(res, 'Could not check chef login status.');
  return data as unknown as ChefStatusResponse;
}

export async function setupChefAccount(username: string, password: string): Promise<ChefSession> {
  const res = await fetch('/api/auth/chef/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await readAuthJson(res, 'Could not create chef login.');
  return data as unknown as ChefSession;
}

export async function loginChef(username: string, password: string): Promise<ChefSession> {
  const res = await fetch('/api/auth/chef/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await readAuthJson(res, 'Wrong chef username or password.');
  return data as unknown as ChefSession;
}

export async function changeChefPassword(
  token: string,
  currentPassword: string,
  newPassword: string,
  newUsername?: string,
): Promise<ChefSession> {
  const res = await fetch('/api/auth/chef/change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword, newUsername }),
  });
  const data = await readAuthJson(res, 'Could not update chef password.');
  return data as unknown as ChefSession;
}

export async function registerCustomer(
  username: string,
  password: string,
  displayName?: string,
): Promise<CustomerSession> {
  const res = await fetch('/api/auth/customer/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, displayName }),
  });
  const data = await readAuthJson(res, 'Could not create customer account.');
  return data as unknown as CustomerSession;
}

export async function loginCustomer(
  username: string,
  password: string,
): Promise<CustomerSession> {
  const res = await fetch('/api/auth/customer/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await readAuthJson(res, 'Wrong username or password.');
  return data as unknown as CustomerSession;
}
