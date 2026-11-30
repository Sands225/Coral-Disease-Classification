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
  PaginatedUploads,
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

// ============================================================
// UPLOADS (User)
// ============================================================

export async function analyzeUpload(formData: FormData): Promise<UploadDetail> {
  const res = await apiClient.post<UploadDetail>('/uploads/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

export async function saveUpload(id: number): Promise<Upload> {
  const res = await apiClient.post<Upload>(`/uploads/${id}/save`);
  return res.data;
}

export async function getMyUploads(page = 1, size = 10): Promise<PaginatedUploads> {
  const res = await apiClient.get<PaginatedUploads>('/uploads/my', {
    params: { page, size },
  });
  return res.data;
}

export async function getUpload(id: number): Promise<UploadDetail> {
  const res = await apiClient.get<UploadDetail>(`/uploads/${id}`);
  return res.data;
}

export function getImageUrl(id: number): string {
  const token = getToken();
  return `${BASE_URL}/uploads/${id}/image?token=${token ?? ''}`;
}

// ============================================================
// ADMIN
// ============================================================

export async function getAdminSummary(): Promise<Summary> {
  const res = await apiClient.get<Summary>('/admin/summary');
  return res.data;
}

export async function getAdminUploads(filters: AdminUploadFilter = {}): Promise<PaginatedUploads> {
  const res = await apiClient.get<PaginatedUploads>('/admin/uploads', { params: filters });
  return res.data;
}

export async function getAdminUpload(id: number): Promise<UploadDetail> {
  const res = await apiClient.get<UploadDetail>(`/admin/uploads/${id}`);
  return res.data;
}

export async function deleteAdminUpload(id: number): Promise<void> {
  await apiClient.delete(`/admin/uploads/${id}`);
}

export function getExportUrl(): string {
  const token = getToken();
  return `${BASE_URL}/admin/exports/csv?token=${token ?? ''}`;
}
