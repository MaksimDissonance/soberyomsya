import Constants from "expo-constants";
import { Platform } from "react-native";
import type {
  ActivityDetails,
  AuthResponse,
  CatalogQuery,
  CatalogResponse,
  CurrentUser,
  MyActivitiesResponse,
} from "./types";

export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    code?: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  // В Expo Go берём IP компьютера из адреса dev-сервера: обычно это тот же Wi-Fi.
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(":")[0];
  if (host) return `http://${host}:3000`;

  if (Platform.OS === "android") return "http://10.0.2.2:3000";
  return "http://localhost:3000";
}

export const API_BASE_URL = resolveApiBaseUrl();

async function request<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    formData?: FormData;
    token?: string | null;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onAbort);
  const hasJsonBody = options.body !== undefined && !options.formData;

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(hasJsonBody ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.formData ?? (hasJsonBody ? JSON.stringify(options.body) : undefined),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => null)) as
      | (T & { error?: string; code?: string; fieldErrors?: Record<string, string> })
      | null;

    if (!response.ok) {
      throw new ApiError(
        data?.error ?? `Сервер ответил ошибкой ${response.status}.`,
        response.status,
        data?.code,
        data?.fieldErrors,
      );
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError("Сервер не отвечает. Проверьте интернет и попробуйте ещё раз.", 0);
    }
    throw new ApiError(
      `Не удалось связаться с сервером (${API_BASE_URL}). Проверьте, что сайт запущен в той же сети.`,
      0,
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}

export const api = {
  baseUrl: API_BASE_URL,

  getCatalog(query: CatalogQuery, token?: string | null): Promise<CatalogResponse> {
    const params = new URLSearchParams();
    if (query.category) params.set("category", query.category);
    if (query.city) params.set("city", query.city);
    if (query.type && query.type !== "all") params.set("type", query.type);
    if (query.when) params.set("when", query.when);
    const suffix = params.toString() ? `?${params.toString()}` : "";
    return request<CatalogResponse>(`/api/v1/activities${suffix}`, { token });
  },

  getActivity(id: string, token?: string | null): Promise<ActivityDetails> {
    return request<ActivityDetails>(`/api/v1/activities/${encodeURIComponent(id)}`, { token });
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: { email, password },
    });
  },

  register(data: {
    email: string;
    password: string;
    ageConfirmed: boolean;
    termsAccepted: boolean;
  }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: data,
    });
  },

  logout(token: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/v1/auth/logout", {
      method: "POST",
      token,
    });
  },

  getMe(token: string): Promise<{ user: CurrentUser }> {
    return request<{ user: CurrentUser }>("/api/v1/me", { token });
  },

  updateMe(
    token: string,
    data: { displayName: string; bio: string },
  ): Promise<{ user: CurrentUser }> {
    return request<{ user: CurrentUser }>("/api/v1/me", {
      method: "PATCH",
      token,
      body: data,
    });
  },

  getMyActivities(token: string): Promise<MyActivitiesResponse> {
    return request<MyActivitiesResponse>("/api/v1/me/activities", { token });
  },

  uploadAvatar(token: string, formData: FormData): Promise<{ avatarImage: string }> {
    return request<{ avatarImage: string }>("/api/v1/me/avatar", {
      method: "POST",
      token,
      formData,
    });
  },

  removeAvatar(token: string): Promise<{ avatarImage: null }> {
    return request<{ avatarImage: null }>("/api/v1/me/avatar", {
      method: "DELETE",
      token,
    });
  },

  activityAction(
    id: string,
    action: "join" | "leave" | "cancel",
    token: string,
  ): Promise<{ activity: ActivityDetails | null }> {
    return request<{ activity: ActivityDetails | null }>(
      `/api/v1/activities/${encodeURIComponent(id)}/${action}`,
      { method: "POST", token },
    );
  },
};
