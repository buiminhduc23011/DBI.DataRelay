export interface RuntimeStatusDto {
  isRunning: boolean;
  totalTags: number;
  connectedDevices: number;
  projectFilePath: string;
}

export interface LogEntryDto {
  timestamp: string;
  type: 'Info' | 'Warning' | 'Error' | 'Success' | string;
  source: string;
  message: string;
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

export interface LoadProjectResponse {
  loaded: boolean;
  project: ProjectConfig;
}

export const PROTOCOLS = [
  'ModbusTCP', 'ModbusRTU', 'ModbusASCII',
  'SiemensS7', 'MitsubishiMC', 'Delta',
  'OmronFins', 'OpcUa', 'Simulation',
] as const;
export type Protocol = (typeof PROTOCOLS)[number];

export type ChannelField = 'IpAddress' | 'Port' | 'SerialPort' | 'BaudRate';
export type DeviceField = 'SlaveId' | 'Rack' | 'Slot' | 'PlcModel';

export const PROTOCOL_CHANNEL_FIELDS: Record<string, ChannelField[]> = {
  ModbusTCP: ['IpAddress', 'Port'],
  ModbusRTU: ['SerialPort', 'BaudRate'],
  ModbusASCII: ['SerialPort', 'BaudRate'],
  SiemensS7: ['IpAddress', 'Port'],
  MitsubishiMC: ['IpAddress', 'Port'],
  Delta: ['IpAddress', 'Port'],
  OmronFins: ['IpAddress', 'Port'],
  OpcUa: ['IpAddress', 'Port'],
  Simulation: [],
};

export const PROTOCOL_DEVICE_FIELDS: Record<string, DeviceField[]> = {
  ModbusTCP: ['SlaveId'],
  ModbusRTU: ['SlaveId'],
  ModbusASCII: ['SlaveId'],
  SiemensS7: ['Rack', 'Slot', 'PlcModel'],
  MitsubishiMC: [],
  Delta: [],
  OmronFins: [],
  OpcUa: [],
  Simulation: [],
};

export const PROTOCOL_CHANNEL_DEFAULTS: Record<string, Partial<ChannelConfig>> = {
  ModbusTCP: { port: 502 },
  ModbusRTU: { baudRate: 9600 },
  ModbusASCII: { baudRate: 9600 },
  SiemensS7: { port: 102 },
  MitsubishiMC: { port: 5000 },
  Delta: { port: 502 },
  OmronFins: { port: 9600 },
  OpcUa: { port: 4840 },
  Simulation: {},
};

export const PROTOCOL_DEVICE_DEFAULTS: Record<string, Partial<DeviceConfig>> = {
  ModbusTCP: { slaveId: 1 },
  ModbusRTU: { slaveId: 1 },
  ModbusASCII: { slaveId: 1 },
  SiemensS7: { rack: 0, slot: 1 },
  MitsubishiMC: {},
  Delta: {},
  OmronFins: {},
  OpcUa: {},
  Simulation: {},
};

export const TAG_ADDRESS_RULES: Record<string, { pattern: RegExp; hint: string }> = {
  ModbusTCP: { pattern: /^\d{1,6}$/, hint: 'Numeric register (e.g. 100, 40001)' },
  ModbusRTU: { pattern: /^\d{1,6}$/, hint: 'Numeric register (e.g. 100, 40001)' },
  ModbusASCII: { pattern: /^\d{1,6}$/, hint: 'Numeric register (e.g. 100, 40001)' },
  SiemensS7: { pattern: /^(DB\d+\.DB[XBWD]\d+(\.\d+)?|[MIQT][WDLB]?\d+(\.\d+)?)$/i, hint: 'e.g. DB1.DBW0, MW4, M0.3, IW0' },
  MitsubishiMC: { pattern: /^[DXYMRST]\d+$/i, hint: 'e.g. D100, M10, X20, Y30' },
  Delta: { pattern: /^[DMSXYCT]\d+$/i, hint: 'e.g. D100, M10, X20' },
  OmronFins: { pattern: /^(DM|CIO|WR|HR|AR|EM|TIM|CNT)\d+(\.\d+)?$/i, hint: 'e.g. DM100, CIO0.5, WR10' },
  OpcUa: { pattern: /^.+$/, hint: 'OPC UA node ID' },
  Simulation: { pattern: /^.+$/, hint: 'Any address' },
};

export const DATA_TYPES = [
  'Bool', 'Int16', 'UInt16', 'Int32', 'UInt32',
  'Float', 'Double', 'String', 'ByteArray',
] as const;

export const SCALING_TYPES = ['None', 'Linear', 'SquareRoot'] as const;
