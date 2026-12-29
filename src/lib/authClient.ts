import { ChefSession, CustomerSession } from '../types';

export interface ChefStatusResponse {
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
  username: string | null;
  displayName: string | null;
}

export async function getChefStatus(token?: string | null): Promise<ChefStatusResponse> {
  const res = await fetch('/api/auth/chef/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Could not check chef login status.');
  }
  return data as ChefStatusResponse;
}

export async function setupChefAccount(username: string, password: string): Promise<ChefSession> {
  const res = await fetch('/api/auth/chef/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Could not create chef login.');
  }
  return data as ChefSession;
}

export async function loginChef(username: string, password: string): Promise<ChefSession> {
  const res = await fetch('/api/auth/chef/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Wrong chef username or password.');
  }
  return data as ChefSession;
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Could not update chef password.');
  }
  return data as ChefSession;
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Could not create customer account.');
  }
  return data as CustomerSession;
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Wrong username or password.');
  }
  return data as CustomerSession;
}
