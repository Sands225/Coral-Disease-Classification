// ============================================================
// TypeScript interfaces untuk Coral BHD Frontend
// ============================================================

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: 'user' | 'admin';
  created_at: string;
}

export interface Detection {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  confidence: number;
  class_id: number;
  class_name: string;
  label_id: string;
}

export interface Prediction {
  id: number;
  model_version?: string;
  predicted_class: string;
  confidence: number;
  prob_bleaching: number;
  prob_dead: number;
  prob_healthy: number;
  detection_count: number;
  inference_ms: number;
  detections: Detection[];
}

export interface Upload {
  id: number;
  code: string;
  original_filename: string;
  file_size: number;
  latitude?: number;
  longitude?: number;
  location_name?: string;
  site_name?: string;
  depth_m?: number;
  status: 'draft' | 'saved';
  created_at: string;
  prediction?: Prediction;
  uploader_name?: string;
}

export interface UploadDetail extends Upload {
  prediction: Prediction;
}

export interface Summary {
  total_uploads: number;
  count_healthy: number;
  count_bleaching: number;
  count_dead: number;
  avg_confidence: number;
}

export interface PaginatedUploads {
  items: Upload[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface RegisterData {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface AdminUploadFilter {
  page?: number;
  size?: number;
  predicted_class?: string;
  site_name?: string;
  search?: string;
  date_from?: string;
  date_to?: string;
}

export type CoralClass = 'Healthy' | 'Bleaching' | 'Dead';
