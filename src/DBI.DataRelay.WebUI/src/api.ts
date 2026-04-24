import axios from 'axios';
import type {
  DataTransferCreate,
  DataTransferDto,
  DataTransferUpdate,
  ProjectConfig,
  RuntimeStatusDto,
} from './types';

const client = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

export const api = {
  status: () => client.get<RuntimeStatusDto>('/status').then(r => r.data),
  project: () => client.get<ProjectConfig>('/project').then(r => r.data),
  loadProject: () => client.post<{ loaded: boolean }>('/project/load').then(r => r.data),
  saveProject: () => client.post<{ filePath: string }>('/project/save').then(r => r.data),
  importProject: (project: ProjectConfig) =>
    client.post<ProjectConfig>('/project', { project }).then(r => r.data),
  tags: () => client.get<string[]>('/tags').then(r => r.data),
  start: () => client.post('/runtime/start').then(r => r.data),
  stop: () => client.post('/runtime/stop').then(r => r.data),
  transfers: () => client.get<DataTransferDto[]>('/datatransfers').then(r => r.data),
  createTransfer: (data: DataTransferCreate) =>
    client.post<DataTransferDto>('/datatransfers', data).then(r => r.data),
  updateTransfer: (id: string, data: DataTransferUpdate) =>
    client.put<DataTransferDto>(`/datatransfers/${id}`, data).then(r => r.data),
  deleteTransfer: (id: string) => client.delete(`/datatransfers/${id}`),
};

export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: string; title?: string } | undefined;
    return data?.error ?? data?.title ?? error.message;
  }

  return error instanceof Error ? error.message : String(error);
}
