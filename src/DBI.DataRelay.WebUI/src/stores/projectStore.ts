import { create } from 'zustand';
import { channelApi, deviceApi, projectApi, tagApi } from '../api';
import type { ChannelConfig, DeviceConfig, ProjectConfig, TagConfig } from '../types';

export type SelectedNodeType = 'project' | 'channel' | 'device' | 'tag' | null;

interface ProjectStore {
  project: ProjectConfig | null;
  loading: boolean;
  selectedNodeId: string | null;
  selectedNodeType: SelectedNodeType;
  selectedChannelId: string | null;
  selectedDeviceId: string | null;
  selectedTagId: string | null;

  setProject: (project: ProjectConfig | null) => void;
  loadProject: () => Promise<void>;
  saveProject: () => Promise<void>;
  loadFromFile: () => Promise<void>;
  newProject: () => Promise<void>;
  importProjectFile: (file: File) => Promise<void>;
  importProjectJson: (project: ProjectConfig) => Promise<void>;
  exportProject: () => Promise<Blob>;
  updateProject: (changes: Partial<ProjectConfig>) => Promise<void>;
  selectNode: (id: string, type: Exclude<SelectedNodeType, null>, channelId?: string, deviceId?: string) => void;

  addChannel: (data: Omit<ChannelConfig, 'id' | 'devices'>) => Promise<void>;
  updateChannel: (id: string, data: Partial<ChannelConfig>) => Promise<void>;
  deleteChannel: (id: string) => Promise<void>;

  addDevice: (channelId: string, data: Omit<DeviceConfig, 'id' | 'tags' | 'tagGroups'>) => Promise<void>;
  updateDevice: (channelId: string, id: string, data: Partial<DeviceConfig>) => Promise<void>;
  deleteDevice: (channelId: string, id: string) => Promise<void>;

  addTag: (deviceId: string, data: Omit<TagConfig, 'id'>) => Promise<void>;
  updateTag: (deviceId: string, id: string, data: Partial<TagConfig>) => Promise<void>;
  deleteTag: (deviceId: string, id: string) => Promise<void>;

  getChannel: (id: string) => ChannelConfig | undefined;
  getDevice: (id: string) => DeviceConfig | undefined;
  getTag: (id: string) => TagConfig | undefined;
}

function mergeProject(project: ProjectConfig | null) {
  return { project, loading: false };
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: null,
  loading: false,
  selectedNodeId: 'project',
  selectedNodeType: 'project',
  selectedChannelId: null,
  selectedDeviceId: null,
  selectedTagId: null,

  setProject: (project) => {
    set(mergeProject(project));
  },

  loadProject: async () => {
    set({ loading: true });
    const project = await projectApi.getProject();
    set(mergeProject(project));
  },

  saveProject: async () => {
    await projectApi.saveProject();
  },

  loadFromFile: async () => {
    set({ loading: true });
    const response = await projectApi.loadProject();
    set(mergeProject(response.project));
  },

  newProject: async () => {
    const project = await projectApi.newProject();
    set({
      ...mergeProject(project),
      selectedNodeId: 'project',
      selectedNodeType: 'project',
      selectedChannelId: null,
      selectedDeviceId: null,
      selectedTagId: null,
    });
  },

  importProjectFile: async (file: File) => {
    const project = await projectApi.importProjectFile(file);
    set(mergeProject(project));
  },

  importProjectJson: async (project) => {
    const next = await projectApi.importProject(project);
    set(mergeProject(next));
  },

  exportProject: async () => projectApi.exportProject(),

  updateProject: async (changes) => {
    const project = await projectApi.updateProject({ projectName: changes.projectName });
    set(mergeProject(project));
  },

  selectNode: (id, type, channelId, deviceId) => {
    set({
      selectedNodeId: id,
      selectedNodeType: type,
      selectedChannelId: type === 'channel' ? id : (channelId ?? null),
      selectedDeviceId: type === 'device' ? id : (deviceId ?? null),
      selectedTagId: type === 'tag' ? id : null,
    });
  },

  addChannel: async (data) => {
    const channel = await channelApi.create(data);
    set(state => ({
      project: state.project ? { ...state.project, channels: [...state.project.channels, channel] } : state.project,
    }));
  },

  updateChannel: async (id, data) => {
    const updated = await channelApi.update(id, data);
    set(state => ({
      project: state.project
        ? { ...state.project, channels: state.project.channels.map(channel => channel.id === id ? updated : channel) }
        : state.project,
    }));
  },

  deleteChannel: async (id) => {
    await channelApi.delete(id);
    set(state => ({
      project: state.project ? { ...state.project, channels: state.project.channels.filter(channel => channel.id !== id) } : state.project,
      selectedNodeId: state.selectedNodeId === id ? 'project' : state.selectedNodeId,
      selectedNodeType: state.selectedNodeId === id ? 'project' : state.selectedNodeType,
      selectedChannelId: state.selectedChannelId === id ? null : state.selectedChannelId,
      selectedDeviceId: state.selectedChannelId === id ? null : state.selectedDeviceId,
      selectedTagId: state.selectedChannelId === id ? null : state.selectedTagId,
    }));
  },

  addDevice: async (channelId, data) => {
    const device = await deviceApi.create(channelId, data);
    set(state => ({
      project: state.project
        ? {
            ...state.project,
            channels: state.project.channels.map(channel =>
              channel.id === channelId ? { ...channel, devices: [...channel.devices, device] } : channel,
            ),
          }
        : state.project,
    }));
  },

  updateDevice: async (channelId, id, data) => {
    const updated = await deviceApi.update(channelId, id, data);
    set(state => ({
      project: state.project
        ? {
            ...state.project,
            channels: state.project.channels.map(channel =>
              channel.id === channelId
                ? { ...channel, devices: channel.devices.map(device => device.id === id ? updated : device) }
                : channel,
            ),
          }
        : state.project,
    }));
  },

  deleteDevice: async (channelId, id) => {
    await deviceApi.delete(channelId, id);
    set(state => ({
      project: state.project
        ? {
            ...state.project,
            channels: state.project.channels.map(channel =>
              channel.id === channelId ? { ...channel, devices: channel.devices.filter(device => device.id !== id) } : channel,
            ),
          }
        : state.project,
      selectedNodeId: state.selectedNodeId === id ? channelId : state.selectedNodeId,
      selectedNodeType: state.selectedNodeId === id ? 'channel' : state.selectedNodeType,
      selectedDeviceId: state.selectedDeviceId === id ? null : state.selectedDeviceId,
      selectedTagId: state.selectedDeviceId === id ? null : state.selectedTagId,
    }));
  },

  addTag: async (deviceId, data) => {
    const tag = await tagApi.create(deviceId, data);
    set(state => ({
      project: state.project
        ? {
            ...state.project,
            channels: state.project.channels.map(channel => ({
              ...channel,
              devices: channel.devices.map(device =>
                device.id === deviceId ? { ...device, tags: [...device.tags, tag] } : device,
              ),
            })),
          }
        : state.project,
    }));
  },

  updateTag: async (deviceId, id, data) => {
    const updated = await tagApi.update(deviceId, id, data);
    set(state => ({
      project: state.project
        ? {
            ...state.project,
            channels: state.project.channels.map(channel => ({
              ...channel,
              devices: channel.devices.map(device =>
                device.id === deviceId ? { ...device, tags: device.tags.map(tag => tag.id === id ? updated : tag) } : device,
              ),
            })),
          }
        : state.project,
    }));
  },

  deleteTag: async (deviceId, id) => {
    await tagApi.delete(deviceId, id);
    set(state => ({
      project: state.project
        ? {
            ...state.project,
            channels: state.project.channels.map(channel => ({
              ...channel,
              devices: channel.devices.map(device =>
                device.id === deviceId ? { ...device, tags: device.tags.filter(tag => tag.id !== id) } : device,
              ),
            })),
          }
        : state.project,
      selectedNodeId: state.selectedNodeId === id ? deviceId : state.selectedNodeId,
      selectedNodeType: state.selectedNodeId === id ? 'device' : state.selectedNodeType,
      selectedTagId: state.selectedTagId === id ? null : state.selectedTagId,
    }));
  },

  getChannel: id => get().project?.channels.find(channel => channel.id === id),
  getDevice: id => get().project?.channels.flatMap(channel => channel.devices).find(device => device.id === id),
  getTag: id => get().project?.channels.flatMap(channel => channel.devices).flatMap(device => device.tags).find(tag => tag.id === id),
}));
