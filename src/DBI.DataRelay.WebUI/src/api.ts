import axios from 'axios';
import type {
  ChannelConfig,
  DataTransferCreate,
  DataTransferDto,
  DataTransferUpdate,
  DeviceConfig,
  LoadProjectResponse,
  LogEntryDto,
  ProjectConfig,
  RuntimeStatusDto,
  TagConfig,
} from './types';

const client = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

export const projectApi = {
  getProject: () => client.get<ProjectConfig>('/project').then(r => r.data),
  saveProject: () => client.post<{ filePath: string }>('/project/save').then(r => r.data),
  loadProject: () => client.post<LoadProjectResponse>('/project/load').then(r => r.data),
  newProject: () => client.post<ProjectConfig>('/project/new').then(r => r.data),
  exportProject: () => client.get('/project/export', { responseType: 'blob' }).then(r => r.data as Blob),
  importProjectFile: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return client.post<ProjectConfig>('/project/import', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data);
  },
  importProject: (project: ProjectConfig) => client.post<ProjectConfig>('/project', { project }).then(r => r.data),
  updateProject: (data: { projectName?: string }) => client.put<ProjectConfig>('/project', data).then(r => r.data),
};

export const logApi = {
  getAll: (limit = 200) => client.get<LogEntryDto[]>(`/logs?limit=${limit}`).then(r => r.data),
  clear: () => client.delete('/logs'),
};

export const channelApi = {
  create: (data: Omit<ChannelConfig, 'id' | 'devices'>) => client.post<ChannelConfig>('/channels', data).then(r => r.data),
  update: (id: string, data: Partial<ChannelConfig>) => client.put<ChannelConfig>(`/channels/${id}`, data).then(r => r.data),
  delete: (id: string) => client.delete(`/channels/${id}`),
};

export const deviceApi = {
  create: (channelId: string, data: Omit<DeviceConfig, 'id' | 'tags' | 'tagGroups'>) => client.post<DeviceConfig>(`/channels/${channelId}/devices`, data).then(r => r.data),
  update: (channelId: string, id: string, data: Partial<DeviceConfig>) => client.put<DeviceConfig>(`/channels/${channelId}/devices/${id}`, data).then(r => r.data),
  delete: (channelId: string, id: string) => client.delete(`/channels/${channelId}/devices/${id}`),
};

export const tagApi = {
  create: (deviceId: string, data: Omit<TagConfig, 'id'>) => client.post<TagConfig>(`/devices/${deviceId}/tags`, data).then(r => r.data),
  update: (deviceId: string, id: string, data: Partial<TagConfig>) => client.put<TagConfig>(`/devices/${deviceId}/tags/${id}`, data).then(r => r.data),
  delete: (deviceId: string, id: string) => client.delete(`/devices/${deviceId}/tags/${id}`),
};

export const api = {
  status: () => client.get<RuntimeStatusDto>('/status').then(r => r.data),
  project: () => client.get<ProjectConfig>('/project').then(r => r.data),
  loadProject: () => client.post<LoadProjectResponse>('/project/load').then(r => r.data),
  saveProject: () => client.post<{ filePath: string }>('/project/save').then(r => r.data),
  importProject: (project: ProjectConfig) => client.post<ProjectConfig>('/project', { project }).then(r => r.data),
  start: () => client.post('/runtime/start').then(r => r.data),
  stop: () => client.post('/runtime/stop').then(r => r.data),
  transfers: () => client.get<DataTransferDto[]>('/datatransfers').then(r => r.data),
  createTransfer: (data: DataTransferCreate) => client.post<DataTransferDto>('/datatransfers', data).then(r => r.data),
  updateTransfer: (id: string, data: DataTransferUpdate) => client.put<DataTransferDto>(`/datatransfers/${id}`, data).then(r => r.data),
  deleteTransfer: (id: string) => client.delete(`/datatransfers/${id}`),
};

export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: string; title?: string; message?: string } | undefined;
    return data?.error ?? data?.message ?? data?.title ?? error.message;
  }

  return error instanceof Error ? error.message : String(error);
}
