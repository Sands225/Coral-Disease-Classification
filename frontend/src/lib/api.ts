// ============================================================
// Axios instance + semua API calls untuk Coral BHD
// ============================================================

import axios from 'axios';
import {
  User,
  RegisterData,
  TokenResponse,
  Upload,
  UploadDetail,
  UploadSaveData,
  PredictionVerifyData,
  PaginatedUploads,
  SpatialOverviewResponse,
  Summary,
  AdminUploadFilter,
} from './types';
import { getToken, clearToken } from './auth';

const BASE_URL = '/api/v1';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: tambahkan JWT token ke setiap request
apiClient.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle 401 dengan redirect ke login (kecuali endpoint auth)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl: string = error.config?.url || '';
    const isAuthRequest = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthRequest) {
      clearToken();
      const isAdmin = window.location.pathname.startsWith('/admin');
      window.location.href = isAdmin ? '/admin/login' : '/login';
    }
    return Promise.reject(error);
  }
);

// Helper untuk pesan error Bahasa Indonesia
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') {
      // Map common error messages
      const msgMap: Record<string, string> = {
        'Incorrect email or password': 'Email atau kata sandi tidak valid.',
        'Invalid email or password.': 'Email atau kata sandi tidak valid.',
        'Email already registered': 'Email sudah terdaftar. Silakan gunakan email lain.',
        'A user with this email already exists.': 'Email sudah terdaftar. Silakan gunakan email lain.',
        'User not found': 'Pengguna tidak ditemukan.',
        'Not authenticated': 'Sesi Anda telah berakhir. Silakan masuk kembali.',
        'Not enough permissions': 'Anda tidak memiliki akses ke halaman ini.',
        'Upload not found': 'Data unggahan tidak ditemukan.',
        'Model not available': 'Model AI belum tersedia, hubungi admin.',
      };
      return msgMap[detail] ?? detail;
    }
    if (error.response?.status === 422) return 'Data yang dikirim tidak valid. Periksa kembali formulir.';
    if (error.response?.status === 500) return 'Terjadi kesalahan pada server. Coba lagi nanti.';
    if (error.response?.status === 404) return 'Data tidak ditemukan.';
    if (!error.response) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
  }
  return 'Terjadi kesalahan. Silakan coba lagi.';
}

// ============================================================
// AUTH
// ============================================================

export async function register(data: RegisterData): Promise<User> {
  const res = await apiClient.post<User>('/auth/register', data);
  return res.data;
}

export async function login(email: string, password: string): Promise<TokenResponse> {
  const res = await apiClient.post<TokenResponse>('/auth/login', { email, password });
  return res.data;
}

export async function getMe(): Promise<User> {
  const res = await apiClient.get<User>('/auth/me');
  return res.data;
}

export async function forgotPassword(
  email: string,
  portal: 'user' | 'admin' = 'user'
): Promise<{ message: string; reset_token: string }> {
  const res = await apiClient.post<{ message: string; reset_token: string }>(
    '/auth/forgot-password',
    { email, portal }
  );
  return res.data;
}

export async function resetPassword(
  token: string,
  new_password: string
): Promise<{ message: string }> {
  const res = await apiClient.post<{ message: string }>('/auth/reset-password', {
    token,
    new_password,
  });
  return res.data;
}

// ============================================================
// UPLOADS (User)
// ============================================================

const LABEL_ID_MAP: Record<string, string> = {
  bleaching: 'Memutih',
  dead: 'Mati',
  healthy: 'Sehat',
};

function normalizePrediction(rawPred: any): any {
  if (!rawPred) return undefined;
  let detections: any[] = [];
  if (Array.isArray(rawPred.detections)) {
    detections = rawPred.detections;
  } else if (typeof rawPred.raw_output === 'string' && rawPred.raw_output.trim()) {
    try {
      const parsed = JSON.parse(rawPred.raw_output);
      if (Array.isArray(parsed)) {
        detections = parsed.map((d: any) => {
          const xyxy = Array.isArray(d.xyxy) ? d.xyxy : [0, 0, 0, 0];
          const clsName = d.cls_name || d.class_name || 'healthy';
          return {
            x1: d.x1 ?? xyxy[0] ?? 0,
            y1: d.y1 ?? xyxy[1] ?? 0,
            x2: d.x2 ?? xyxy[2] ?? 0,
            y2: d.y2 ?? xyxy[3] ?? 0,
            confidence: d.confidence ?? d.conf ?? 0,
            class_id: d.class_id ?? d.cls ?? 0,
            class_name: clsName,
            label_id: d.label_id ?? LABEL_ID_MAP[clsName] ?? clsName,
          };
        });
      }
    } catch {
      detections = [];
    }
  }
  return { ...rawPred, detections };
}

function normalizeUpload(raw: any): UploadDetail {
  const firstPred = raw.prediction ?? raw.predictions?.[0];
  return {
    ...raw,
    prediction: normalizePrediction(firstPred),
  };
}

export async function analyzeUpload(formData: FormData): Promise<UploadDetail> {
  const res = await apiClient.post('/uploads/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return normalizeUpload(res.data);
}

export async function saveUpload(id: number, payload: UploadSaveData = {}): Promise<UploadDetail> {
  const res = await apiClient.patch(`/uploads/${id}/save`, payload);
  return normalizeUpload(res.data);
}

export async function getMyUploads(page = 1, size = 10): Promise<PaginatedUploads> {
  const res = await apiClient.get('/uploads/me', {
    params: { page, size },
  });
  const list = Array.isArray(res.data) ? res.data : res.data?.items || [];
  const items: Upload[] = list.map((u: any) => ({
    ...u,
    prediction: u.prediction
      ? normalizePrediction(u.prediction)
      : u.predicted_class
        ? {
          id: 0,
          predicted_class: u.predicted_class,
          confidence: u.confidence ?? 0,
          prob_bleaching: 0,
          prob_dead: 0,
          prob_healthy: 0,
          detection_count: 0,
          inference_ms: 0,
          detections: [],
        }
        : undefined,
  }));
  const total = typeof res.data?.total === 'number' ? res.data.total : items.length;
  const pages = typeof res.data?.pages === 'number' ? res.data.pages : Math.max(1, Math.ceil(total / size));
  return {
    items,
    total,
    page: res.data?.page ?? page,
    size: res.data?.size ?? size,
    pages,
  };
}

export async function getUpload(id: number): Promise<UploadDetail> {
  const res = await apiClient.get(`/uploads/${id}`);
  return normalizeUpload(res.data);
}

export async function fetchUploadImageBlob(id: number): Promise<Blob> {
  const res = await apiClient.get(`/uploads/${id}/image`, {
    responseType: 'blob',
  });
  return res.data;
}

// ============================================================
// ADMIN
// ============================================================

export async function getAdminSummary(): Promise<Summary> {
  const res = await apiClient.get<Summary>('/admin/summary');
  return res.data;
}

export async function getAdminUploads(filters: AdminUploadFilter = {}): Promise<PaginatedUploads> {
  const params: Record<string, any> = {
    page: filters.page ?? 1,
    size: filters.size ?? 12,
  };
  if (filters.predicted_class) params.class = filters.predicted_class;
  if (filters.site_name) params.site_name = filters.site_name;
  if (filters.search) params.search = filters.search;
  if (filters.date_from) params.date_from = filters.date_from;
  if (filters.date_to) params.date_to = filters.date_to;

  const res = await apiClient.get('/admin/uploads', { params });
  const list = Array.isArray(res.data) ? res.data : res.data?.items || [];
  const items = list.map(normalizeUpload);
  const total = typeof res.data?.total === 'number' ? res.data.total : items.length;
  const pages = typeof res.data?.pages === 'number' ? res.data.pages : Math.max(1, Math.ceil(total / params.size));
  return {
    items,
    total,
    page: res.data?.page ?? params.page,
    size: res.data?.size ?? params.size,
    pages,
  };
}

export async function getAdminUpload(id: number): Promise<UploadDetail> {
  const res = await apiClient.get(`/admin/uploads/${id}`);
  return normalizeUpload(res.data);
}

export async function deleteAdminUpload(id: number): Promise<void> {
  await apiClient.delete(`/admin/uploads/${id}`);
}

export async function verifyAdminUpload(
  id: number,
  payload: PredictionVerifyData
): Promise<UploadDetail> {
  const res = await apiClient.patch(`/admin/uploads/${id}/verify`, payload);
  return normalizeUpload(res.data);
}

export async function downloadVerifiedDatasetZip(): Promise<void> {
  const res = await apiClient.get('/admin/dataset/export', {
    responseType: 'blob',
  });
  const blob = new Blob([res.data], { type: 'application/zip' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'coral_bhd_verified_yolo.zip');
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function getAdminSpatial(
  filters: AdminUploadFilter = {}
): Promise<SpatialOverviewResponse> {
  const params: Record<string, any> = {};
  if (filters.predicted_class) params.class = filters.predicted_class;
  if (filters.site_name) params.site_name = filters.site_name;
  if (filters.search) params.search = filters.search;
  if (filters.date_from) params.date_from = filters.date_from;
  if (filters.date_to) params.date_to = filters.date_to;

  const res = await apiClient.get<SpatialOverviewResponse>('/admin/spatial', { params });
  return res.data;
}

export async function fetchAdminGradcamBlob(
  id: number,
  targetClass?: string
): Promise<{ blob: Blob; method: string }> {
  const params: Record<string, string> = {};
  if (targetClass) params.target_class = targetClass;
  const res = await apiClient.get(`/admin/uploads/${id}/gradcam`, {
    params,
    responseType: 'blob',
  });
  const method = (res.headers?.['x-xai-method'] as string) || 'gradcam';
  return { blob: res.data, method };
}

export async function downloadAdminExportCsv(filters: AdminUploadFilter = {}): Promise<void> {
  const params: Record<string, any> = {};
  if (filters.predicted_class) params.class = filters.predicted_class;
  if (filters.site_name) params.site_name = filters.site_name;
  if (filters.search) params.search = filters.search;
  if (filters.date_from) params.date_from = filters.date_from;
  if (filters.date_to) params.date_to = filters.date_to;

  const res = await apiClient.get('/admin/export.csv', {
    params,
    responseType: 'blob',
  });
  const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'coral_bhd_export.csv');
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function getAdminUsers(): Promise<User[]> {
  const res = await apiClient.get<User[]>('/admin/users');
  return res.data;
}

export async function adminResetUserPassword(
  userId: number,
  newPassword: string
): Promise<{ message: string }> {
  const res = await apiClient.patch<{ message: string }>(
    `/admin/users/${userId}/reset-password`,
    { new_password: newPassword }
  );
  return res.data;
}
