const API_BASE = '/api';

function getToken(): string | null {
  try {
    return localStorage.getItem('prequal_token');
  } catch {
    return null;
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem('prequal_token');
  } catch {
    // ignore
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<{ success: boolean; data?: T; error?: string }> {
  const token = getToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  // Handle 401 — clear token and redirect to login
  if (res.status === 401) {
    clearToken();
    // Only redirect if not already on login/signup pages
    if (
      !window.location.pathname.startsWith('/login') &&
      !window.location.pathname.startsWith('/signup')
    ) {
      window.location.href = '/login';
    }
  }

  const json = await res.json();
  return json;
}
