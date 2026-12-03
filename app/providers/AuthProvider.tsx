// Синхронизирует состояние пользователя с серверными auth-маршрутами.

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

// Безопасные поля пользователя: без passwordHash и без токена.
export type SessionUser = {
  id: string;
  name: string;
  email: string;
};

// Результат входа или регистрации: успех либо список ошибок сервера.
export type AuthActionResult = {
  ok: boolean;
  errors: string[];
};

// Данные, которые отправляем на регистрацию.
export type RegistrationPayload = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

// Состояние сессии: до ответа /api/auth/me пользователь ещё не известен.
export type AuthStatus = "loading" | "authenticated" | "guest";

// Задаём контракт данных и функций контекста.
type AuthContextValue = {
  user: SessionUser | null;
  status: AuthStatus;
  // Оставлено для существующих компонентов: равно status === "loading".
  loading: boolean;
  // Повторно читает сессию с сервера, например после ответа 401.
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  register: (payload: RegistrationPayload) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Безопасно разбираем JSON: у не-JSON ответа может быть пустое тело.
async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// Извлекаем массив ошибок из формата { errors: string[] }.
function toErrors(data: Record<string, unknown>): string[] {
  return Array.isArray(data.errors) ? data.errors.map(String) : [];
}

// Объявляем основной компонент этого файла.
export default function AuthProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  // Читаем серверную cookie через /api/auth/me, не трогая её на клиенте.
  const fetchCurrentUser = useCallback(async (): Promise<SessionUser | null> => {
    const response = await fetch("/api/auth/me", {
      cache: "no-store",
      credentials: "same-origin",
    });

    if (!response.ok) return null;

    const data = await readJson(response);
    return (data.user as SessionUser | null) ?? null;
  }, []);

  // Синхронизируем UI с текущей серверной сессией после 401 или входа.
  const refresh = useCallback(async () => {
    const currentUser = await fetchCurrentUser();
    setUser(currentUser);
    setStatus(currentUser ? "authenticated" : "guest");
  }, [fetchCurrentUser]);

  // При первом рендере восстанавливаем сессию из httpOnly cookie.
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      // Сетевая ошибка приравнивается к гостевому состоянию.
      const currentUser = await fetchCurrentUser().catch(() => null);
      if (cancelled) return;

      setUser(currentUser);
      setStatus(currentUser ? "authenticated" : "guest");
    }

    void restore();
    return () => {
      cancelled = true;
    };
  }, [fetchCurrentUser]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ email, password }),
    });
    const data = await readJson(response);

    if (!response.ok) {
      return {
        ok: false,
        errors: toErrors(data).length
          ? toErrors(data)
          : ["Не удалось войти"],
      };
    }

    const currentUser = (data.user as SessionUser | null) ?? null;
    setUser(currentUser);
    setStatus(currentUser ? "authenticated" : "guest");
    return { ok: true, errors: [] };
  }, []);

  const register = useCallback(async (payload: RegistrationPayload) => {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(payload),
    });
    const data = await readJson(response);

    if (!response.ok) {
      return {
        ok: false,
        errors: toErrors(data).length
          ? toErrors(data)
          : ["Не удалось зарегистрироваться"],
      };
    }

    const currentUser = (data.user as SessionUser | null) ?? null;
    setUser(currentUser);
    setStatus(currentUser ? "authenticated" : "guest");
    return { ok: true, errors: [] };
  }, []);

  const logout = useCallback(async () => {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });

    if (!response.ok) {
      const data = await readJson(response);
      throw new Error(toErrors(data)[0] ?? "Не удалось выйти");
    }

    // Очищаем локальное состояние только после подтверждения сервера.
    setUser(null);
    setStatus("guest");
  }, []);

  // Мемоизируем объект контекста до изменения его зависимостей.
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      loading: status === "loading",
      refresh,
      login,
      register,
      logout,
    }),
    [user, status, refresh, login, register, logout],
  );

  // Возвращаем JSX-разметку, которую React выведет на странице.
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Возвращаем контекст и защищаем хук от вызова вне провайдера.
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth должен использоваться внутри AuthProvider");
  }
  return context;
}
