import { useMemo, useState } from 'react';
import { Button, Empty, Input, InputNumber, Select, Table, Tag, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined, TagOutlined } from '@ant-design/icons';
import { apiErrorMessage } from '../../api';
import { useProjectStore } from '../../stores/projectStore';
import type { TagConfig } from '../../types';
import { DATA_TYPES, TAG_ADDRESS_RULES } from '../../types';
import { AddTagModal } from '../modals/AddTagModal';

type EditField = 'name' | 'address' | 'dataType' | 'pollingInterval';

interface EditingCell {
  tagId: string;
  field: EditField;
}

interface TagRow extends TagConfig {
  channelId: string;
  channelName: string;
  deviceId: string;
  deviceName: string;
  protocol: string;
}

interface EditableCellProps {
  value: string | number;
  tagId: string;
  field: EditField;
  editing: EditingCell | null;
  disabled?: boolean;
  onStartEdit: (tagId: string, field: EditField) => void;
  onSave: (tagId: string, field: EditField, value: string | number) => void;
  onCancel: () => void;
  type?: 'text' | 'number' | 'select';
  options?: { label: string; value: string }[];
}

function EditableCell({
  value,
  tagId,
  field,
  editing,
  disabled,
  onStartEdit,
  onSave,
  onCancel,
  type = 'text',
  options,
}: EditableCellProps) {
  const isEditing = editing?.tagId === tagId && editing?.field === field;
  const [tempValue, setTempValue] = useState(value);

  const startEdit = () => {
    if (disabled) return;
    setTempValue(value);
    onStartEdit(tagId, field);
  };

  const save = () => {
    if (tempValue !== value) onSave(tagId, field, tempValue);
    else onCancel();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') save();
    if (event.key === 'Escape') onCancel();
  };

  if (!isEditing) {
    return (
      <div
        className={disabled ? undefined : 'editable-cell'}
        onClick={startEdit}
        title={disabled ? undefined : 'Click to edit'}
      >
        {type === 'number' ? (
          <span className="mono-cell">{value}</span>
        ) : (
          <span>{value || '-'}</span>
        )}
      </div>
    );
  }

  if (type === 'select' && options) {
    return (
      <Select
        size="small"
        autoFocus
        open
        value={String(tempValue)}
        options={options}
        style={{ width: '100%' }}
        popupMatchSelectWidth={false}
        onChange={nextValue => {
          setTempValue(nextValue);
          onSave(tagId, field, nextValue);
        }}
        onBlur={onCancel}
      />
    );
  }

  if (type === 'number') {
    return (
      <InputNumber
        size="small"
        autoFocus
        value={Number(tempValue)}
        min={100}
        max={60000}
        step={100}
        style={{ width: '100%' }}
        onChange={nextValue => setTempValue(nextValue ?? 1000)}
        onBlur={save}
        onKeyDown={handleKeyDown}
      />
    );
  }

  return (
    <Input
      size="small"
      autoFocus
      value={String(tempValue)}
      onChange={event => setTempValue(event.target.value)}
      onBlur={save}
      onKeyDown={handleKeyDown}
    />
  );
}

function collectRows(project: ReturnType<typeof useProjectStore.getState>['project'], selectedNodeType: string | null, selectedNodeId: string | null, selectedChannelId: string | null, selectedDeviceId: string | null): TagRow[] {
  if (!project) return [];

  const rows: TagRow[] = [];
  for (const channel of project.channels) {
    if (selectedNodeType === 'channel' && selectedNodeId !== channel.id) continue;

    for (const device of channel.devices) {
      if ((selectedNodeType === 'device' || selectedNodeType === 'tag') && selectedDeviceId !== device.id && selectedNodeId !== device.id) continue;

      for (const tag of device.tags) {
        rows.push({
          ...tag,
          channelId: channel.id,
          channelName: channel.name,
          deviceId: device.id,
          deviceName: device.name,
          protocol: channel.protocol,
        });
      }
    }
  }

  return rows;
}

interface Props {
  disabled?: boolean;
}

export function TagListTable({ disabled }: Props) {
  const project = useProjectStore(state => state.project);
  const selectedNodeType = useProjectStore(state => state.selectedNodeType);
  const selectedNodeId = useProjectStore(state => state.selectedNodeId);
  const selectedChannelId = useProjectStore(state => state.selectedChannelId);
  const selectedDeviceId = useProjectStore(state => state.selectedDeviceId);
  const selectedTagId = useProjectStore(state => state.selectedTagId);
  const selectNode = useProjectStore(state => state.selectNode);
  const updateTag = useProjectStore(state => state.updateTag);
  const [editing, setEditing] = useState<EditingCell | null>(null);
  const [addTagOpen, setAddTagOpen] = useState(false);

  const rows = useMemo(
    () => collectRows(project, selectedNodeType, selectedNodeId, selectedChannelId, selectedDeviceId),
    [project, selectedNodeType, selectedNodeId, selectedChannelId, selectedDeviceId],
  );

  const contextDeviceId = selectedNodeType === 'device'
    ? selectedNodeId
    : selectedNodeType === 'tag'
      ? selectedDeviceId
      : null;

  const handleSave = async (tagId: string, field: EditField, value: string | number) => {
    const row = rows.find(item => item.id === tagId);
    if (!row) return;

    if (field === 'address' && typeof value === 'string') {
      const rule = TAG_ADDRESS_RULES[row.protocol];
      if (rule && !rule.pattern.test(value)) {
        message.error(`Invalid address format. ${rule.hint}`);
        setEditing(null);
        return;
      }
    }

    try {
      await updateTag(row.deviceId, tagId, { [field]: value });
    } catch (error) {
      message.error(apiErrorMessage(error));
    } finally {
      setEditing(null);
    }
  };

  const columns: ColumnsType<TagRow> = [
    {
      title: 'Name',
      dataIndex: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (value: string, row) => (
        <EditableCell
          value={value}
          tagId={row.id}
          field="name"
          editing={editing}
          disabled={disabled}
          onStartEdit={(tagId, field) => setEditing({ tagId, field })}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      ),
    },
    {
      title: 'Address',
      dataIndex: 'address',
      width: 130,
      render: (value: string, row) => (
        <EditableCell
          value={value}
          tagId={row.id}
          field="address"
          editing={editing}
          disabled={disabled}
          onStartEdit={(tagId, field) => setEditing({ tagId, field })}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      ),
    },
    {
      title: 'Data Type',
      dataIndex: 'dataType',
      width: 120,
      render: (value: string, row) => (
        <EditableCell
          value={value}
          tagId={row.id}
          field="dataType"
          editing={editing}
          disabled={disabled}
          type="select"
          options={DATA_TYPES.map(type => ({ label: type, value: type }))}
          onStartEdit={(tagId, field) => setEditing({ tagId, field })}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      ),
    },
    {
      title: 'Device',
      dataIndex: 'deviceName',
      width: 150,
      ellipsis: true,
      render: (value: string) => <span className="muted">{value}</span>,
    },
    {
      title: 'Protocol',
      dataIndex: 'protocol',
      width: 120,
      render: (value: string) => <Tag color="blue">{value}</Tag>,
    },
    {
      title: 'Scan (ms)',
      dataIndex: 'pollingInterval',
      width: 110,
      sorter: (a, b) => a.pollingInterval - b.pollingInterval,
      render: (value: number, row) => (
        <EditableCell
          value={value}
          tagId={row.id}
          field="pollingInterval"
          editing={editing}
          disabled={disabled}
          type="number"
          onStartEdit={(tagId, field) => setEditing({ tagId, field })}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      ),
    },
    {
      title: 'Scaling',
      dataIndex: 'scalingType',
      width: 90,
      render: (value: string) => value === 'None' ? <span className="muted">-</span> : value,
    },
  ];

  return (
    <div className="tag-list-shell">
      <div className="tag-list-toolbar">
        <TagOutlined style={{ color: '#34d399' }} />
        <span className="muted">
          {rows.length} tag{rows.length === 1 ? '' : 's'}
          {selectedNodeType === 'device' ? ' in device' : selectedNodeType === 'channel' ? ' in channel' : ''}
        </span>
        <Tooltip title={contextDeviceId ? 'Add Tag' : 'Select a device to add tags'}>
          <Button
            size="small"
            type="dashed"
            icon={<PlusOutlined />}
            disabled={disabled || !contextDeviceId}
            onClick={() => setAddTagOpen(true)}
          >
            Add Tag
          </Button>
        </Tooltip>
      </div>

      <div className="tag-list-table">
        <Table
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          pagination={false}
          scroll={{ x: 900, y: 'calc(100vh - 260px)' }}
          rowSelection={{
            type: 'radio',
            selectedRowKeys: selectedTagId ? [selectedTagId] : [],
            onChange: selectedRowKeys => {
              const tagId = selectedRowKeys[0];
              const row = rows.find(item => item.id === tagId);
              if (row) selectNode(row.id, 'tag', row.channelId, row.deviceId);
            },
          }}
          onRow={row => ({
            onDoubleClick: () => selectNode(row.id, 'tag', row.channelId, row.deviceId),
          })}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  selectedNodeType === 'device'
                    ? 'No tags configured - click Add Tag to start'
                    : 'Select a device from the tree to add tags'
                }
              />
            ),
          }}
        />
      </div>

      <AddTagModal
        open={addTagOpen}
        disabled={disabled}
        deviceId={contextDeviceId ?? ''}
        onClose={() => setAddTagOpen(false)}
      />
    </div>
  );
}
