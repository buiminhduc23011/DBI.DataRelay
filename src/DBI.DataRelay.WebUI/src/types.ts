export interface RuntimeStatusDto {
  isRunning: boolean;
  totalTags: number;
  connectedDevices: number;
  projectFilePath: string;
}

export interface DataTransferDto {
  id: string;
  name: string;
  sourceTagId: string;
  targetTagId: string;
  displaySourcePath: string;
  displayTargetPath: string;
  transferMode: string;
  writeOnlyWhenGood: boolean;
  enabled: boolean;
  description: string | null;
  status: 'Active' | 'SourceBad' | 'Disabled' | string;
}

export interface DataTransferCreate {
  name: string;
  sourceTag: string;
  targetTag: string;
  transferMode?: string;
  writeOnlyWhenGood?: boolean;
  description?: string | null;
}

export interface DataTransferUpdate {
  name?: string;
  sourceTag?: string;
  targetTag?: string;
  transferMode?: string;
  writeOnlyWhenGood?: boolean;
  enabled?: boolean;
  description?: string | null;
}

export interface ProjectConfig {
  projectName: string;
  channels: ChannelConfig[];
  alarmDefinitions?: unknown[];
  derivedTags?: unknown[];
  dataTransfers?: DataTransferDto[];
  mqttConfig?: unknown;
}

export interface ChannelConfig {
  id: string;
  name: string;
  protocol: string;
  ipAddress: string;
  port: number;
  serialPort: string;
  baudRate: number;
  devices: DeviceConfig[];
}

export interface DeviceConfig {
  id: string;
  name: string;
  manufacturer: string;
  model: string;
  slaveId: number;
  rack: number;
  slot: number;
  plcModel: string;
  tags: TagConfig[];
  tagGroups?: unknown[];
}

export interface TagConfig {
  id: string;
  name: string;
  address: string;
  dataType: string;
  pollingInterval: number;
  scalingType: string;
  rawMin: number;
  rawMax: number;
  scaledMin: number;
  scaledMax: number;
  clampLow: boolean;
  clampHigh: boolean;
  groupId?: string | null;
}

export interface FlatTag {
  key: string;
  path: string;
  channel: string;
  device: string;
  tag: string;
  protocol: string;
  address: string;
  dataType: string;
  pollingInterval: number;
}
