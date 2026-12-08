// (c) 2026 Jose AI (https://www.linhut.cn)
// https://github.com/linhut/document-ai-assistant
// Licensed under the MIT License. See the LICENSE file for details.

import { apiClient } from './client';

export interface Seal {
  id: number;
  name: string;
  category: string;
  image_base64: string;
  width_mm: number;
  height_mm: number;
  offset_x_mm: number;
  offset_y_mm: number;
  page_number: number;
  apply_over_date: boolean;
  is_default: boolean;
  notes: string;
  created_at?: string;
  updated_at?: string;
}

export type SealInput = Omit<Seal, 'id' | 'created_at' | 'updated_at'>;

export interface RedHeaderProfile {
  id: number;
  name: string;
  org_name: string;
  doc_number: string;
  signer: string;
  copy_number: string;
  secret_level: string;
  secrecy_period: string;
  urgency: string;
  header_color: string;
  font_family: string;
  font_size_pt: number;
  org_top_mm: number;
  line_color: string;
  line_thickness_pt: number;
  line_gap_mm: number;
  is_upward_document: boolean;
  is_default: boolean;
  notes: string;
  seal_ids: number[];
  seals: Seal[];
  created_at?: string;
  updated_at?: string;
  validation: RedHeaderValidation;
}

export interface RedHeaderInput {
  name: string;
  org_name: string;
  doc_number: string;
  signer: string;
  copy_number: string;
  secret_level: string;
  secrecy_period: string;
  urgency: string;
  header_color: string;
  font_family: string;
  font_size_pt: number;
  org_top_mm: number;
  line_color: string;
  line_thickness_pt: number;
  line_gap_mm: number;
  is_upward_document: boolean;
  is_default: boolean;
  notes: string;
  seal_ids: number[];
}

export interface RedHeaderIssue {
  rule_id: string;
  severity: 'P0' | 'P1' | 'P2';
  field: string;
  message: string;
  standard_ref: string;
  suggested_fix: string;
}

export interface RedHeaderValidation {
  compliant: boolean;
  issues: RedHeaderIssue[];
}

export const listRedHeaders = () =>
  apiClient.get<{ items: RedHeaderProfile[]; total: number }>('/api/resources/red-headers');

export const createRedHeader = (data: RedHeaderInput) =>
  apiClient.post<RedHeaderProfile>('/api/resources/red-headers', data);

export const updateRedHeader = (id: number, data: RedHeaderInput) =>
  apiClient.put<RedHeaderProfile>(`/api/resources/red-headers/${id}`, data);

export const setDefaultRedHeader = (id: number) =>
  apiClient.post<{ success: boolean }>(`/api/resources/red-headers/${id}/default`);

export const validateRedHeader = (data: RedHeaderInput) =>
  apiClient.post<RedHeaderValidation>('/api/resources/red-headers/validate', data);

export const deleteRedHeader = (id: number) =>
  apiClient.delete<{ success: boolean }>(`/api/resources/red-headers/${id}`);

export const listSeals = () =>
  apiClient.get<{ items: Seal[]; total: number }>('/api/resources/seals');

export const createSeal = (data: SealInput) =>
  apiClient.post<Seal>('/api/resources/seals', data);

export const updateSeal = (id: number, data: SealInput) =>
  apiClient.put<Seal>(`/api/resources/seals/${id}`, data);

export const setDefaultSeal = (id: number) =>
  apiClient.post<{ success: boolean }>(`/api/resources/seals/${id}/default`);

export const deleteSeal = (id: number) =>
  apiClient.delete<{ success: boolean }>(`/api/resources/seals/${id}`);
