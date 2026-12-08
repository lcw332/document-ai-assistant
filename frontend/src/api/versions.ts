// (c) 2026 Jose AI (https://www.linhut.cn)
// https://github.com/linhut/document-ai-assistant
// Licensed under the MIT License. See the LICENSE file for details.

import { apiClient } from './client';

export interface DocumentVersionItem {
  id: number;
  version: number;
  change_summary: string;
  created_at: string | null;
  size: number;
  is_current: boolean;
}

export const listVersions = (docId: number) =>
  apiClient.get<{ items: DocumentVersionItem[] }>(`/api/documents/${docId}/versions`);

export const restoreVersion = (docId: number, versionId: number) =>
  apiClient.post<{ success: boolean; version: number; message: string }>(
    `/api/documents/${docId}/versions/${versionId}/restore`
  );

export const deleteVersion = (docId: number, versionId: number) =>
  apiClient.delete<{ success: boolean }>(`/api/documents/${docId}/versions/${versionId}`);
