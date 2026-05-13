import { useMemo, useState } from 'react';
import { Badge, Button, Empty, Popconfirm, Steps, Tooltip, Tree, Typography, message } from 'antd';
import type { DataNode, EventDataNode } from 'antd/es/tree';
import {
  ApiOutlined,
  DeleteOutlined,
  FolderAddOutlined,
  HddOutlined,
  PlusOutlined,
  ProjectOutlined,
  TagOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import { useProjectStore } from '../../stores/projectStore';
import { apiErrorMessage } from '../../api';
import { AddChannelModal } from '../modals/AddChannelModal';
import { AddDeviceModal } from '../modals/AddDeviceModal';
import { AddTagModal } from '../modals/AddTagModal';

interface Props {
  disabled?: boolean;
}

function buildTreeData(project: ReturnType<typeof useProjectStore.getState>['project']): DataNode[] {
  if (!project) return [];

  return [
    {
      key: 'project',
      title: project.projectName,
      icon: <ProjectOutlined style={{ color: '#1668dc' }} />,
      children: project.channels.map(channel => ({
        key: `channel:${channel.id}`,
        title: `${channel.name} (${channel.protocol})`,
        icon: <ApiOutlined style={{ color: '#06b6d4' }} />,
        children: channel.devices.map(device => ({
          key: `device:${device.id}:${channel.id}`,
          title: (
            <span className="tree-node-title">
              <span className="tree-node-label">{device.name}</span>
              {device.tags.length > 0 && <Badge className="tree-node-badge" count={device.tags.length} size="small" />}
            </span>
          ),
          icon: <HddOutlined style={{ color: '#a78bfa' }} />,
          children: device.tags.map(tag => ({
            key: `tag:${tag.id}:${device.id}:${channel.id}`,
            title: `${tag.name} (${tag.address})`,
            icon: <TagOutlined style={{ color: '#34d399' }} />,
            isLeaf: true,
          })),
        })),
      })),
    },
  ];
}

export function ProjectTree({ disabled }: Props) {
  const project = useProjectStore(s => s.project);
  const selectedNodeId = useProjectStore(s => s.selectedNodeId);
  const selectedNodeType = useProjectStore(s => s.selectedNodeType);
  const selectedChannelId = useProjectStore(s => s.selectedChannelId);
  const selectedDeviceId = useProjectStore(s => s.selectedDeviceId);
  const selectNode = useProjectStore(s => s.selectNode);
  const deleteChannel = useProjectStore(s => s.deleteChannel);
  const deleteDevice = useProjectStore(s => s.deleteDevice);
  const deleteTag = useProjectStore(s => s.deleteTag);

  const [expandedKeys, setExpandedKeys] = useState<string[]>(['project']);
  const [addChannelOpen, setAddChannelOpen] = useState(false);
  const [addDeviceOpen, setAddDeviceOpen] = useState(false);
  const [addTagOpen, setAddTagOpen] = useState(false);

  const treeData = useMemo(() => buildTreeData(project), [project]);

  const selectedKeys = selectedNodeId
    ? selectedNodeType === 'project'
      ? ['project']
      : selectedNodeType === 'channel'
        ? [`channel:${selectedNodeId}`]
        : selectedNodeType === 'device'
          ? [`device:${selectedNodeId}:${selectedChannelId}`]
          : selectedNodeType === 'tag'
            ? [`tag:${selectedNodeId}:${selectedDeviceId}:${selectedChannelId}`]
            : []
    : [];

  const handleSelect = (_: unknown, info: { node: EventDataNode<DataNode> }) => {
    const key = String(info.node.key);
    const parts = key.split(':');

    if (parts[0] === 'project') {
      selectNode('project', 'project');
    } else if (parts[0] === 'channel') {
      selectNode(parts[1], 'channel');
    } else if (parts[0] === 'device') {
      selectNode(parts[1], 'device', parts[2]);
    } else if (parts[0] === 'tag') {
      selectNode(parts[1], 'tag', parts[3], parts[2]);
    }
  };

  const handleDelete = async () => {
    if (!selectedNodeId || !selectedNodeType || selectedNodeType === 'project') return;

    try {
      if (selectedNodeType === 'channel') {
        await deleteChannel(selectedNodeId);
      } else if (selectedNodeType === 'device' && selectedChannelId) {
        await deleteDevice(selectedChannelId, selectedNodeId);
      } else if (selectedNodeType === 'tag' && selectedDeviceId) {
        await deleteTag(selectedDeviceId, selectedNodeId);
      }
      message.success('Configuration item deleted');
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const canAddDevice = !disabled && selectedNodeType === 'channel' && Boolean(selectedChannelId);
  const canAddTag = !disabled && selectedNodeType === 'device' && Boolean(selectedDeviceId);
  const canDelete = !disabled && Boolean(selectedNodeId) && selectedNodeType !== 'project';

  return (
    <div className="project-tree-shell">
      <div className="project-tree-toolbar">
        <Tooltip title={disabled ? 'Stop runtime before editing configuration' : 'Add Channel'}>
          <Button size="small" icon={<PlusOutlined />} disabled={disabled} onClick={() => setAddChannelOpen(true)}>
            Channel
          </Button>
        </Tooltip>
        <Tooltip title={canAddDevice ? 'Add Device' : 'Select a channel first'}>
          <Button size="small" icon={<FolderAddOutlined />} disabled={!canAddDevice} onClick={() => setAddDeviceOpen(true)}>
            Device
          </Button>
        </Tooltip>
        <Tooltip title={canAddTag ? 'Add Tag' : 'Select a device first'}>
          <Button size="small" icon={<TagOutlined />} disabled={!canAddTag} onClick={() => setAddTagOpen(true)}>
            Tag
          </Button>
        </Tooltip>
        <Popconfirm
          title="Delete this item and all children?"
          onConfirm={handleDelete}
          disabled={!canDelete}
        >
          <Tooltip title={disabled ? 'Stop runtime before deleting configuration' : 'Delete selected item'}>
            <Button size="small" danger icon={<DeleteOutlined />} disabled={!canDelete} />
          </Tooltip>
        </Popconfirm>
      </div>

      <div className="project-tree-body">
        {!project ? (
          <Empty description="No project loaded" style={{ marginTop: 40 }} />
        ) : project.channels.length === 0 ? (
          <div className="project-empty-steps">
            <Typography.Text type="secondary" className="project-empty-copy">
              Create a channel, then add devices and tags before defining transfer rules.
            </Typography.Text>
            <Steps
              direction="vertical"
              size="small"
              current={-1}
              items={[
                {
                  title: <Typography.Text style={{ fontSize: 12 }}>Add a Channel</Typography.Text>,
                  description: <Typography.Text type="secondary" style={{ fontSize: 11 }}>Modbus TCP, S7, Omron, OPC UA</Typography.Text>,
                  icon: <ApiOutlined style={{ color: '#06b6d4' }} />,
                },
                {
                  title: <Typography.Text style={{ fontSize: 12 }}>Add a Device</Typography.Text>,
                  description: <Typography.Text type="secondary" style={{ fontSize: 11 }}>Connection addressing per protocol</Typography.Text>,
                  icon: <HddOutlined style={{ color: '#a78bfa' }} />,
                },
                {
                  title: <Typography.Text style={{ fontSize: 12 }}>Add Tags</Typography.Text>,
                  description: <Typography.Text type="secondary" style={{ fontSize: 11 }}>Readable or writable data points</Typography.Text>,
                  icon: <TagsOutlined style={{ color: '#34d399' }} />,
                },
              ]}
            />
            <Button
              type="primary"
              size="small"
              block
              disabled={disabled}
              onClick={() => setAddChannelOpen(true)}
            >
              Add First Channel
            </Button>
          </div>
        ) : (
          <Tree
            className="dbi-tree"
            treeData={treeData}
            selectedKeys={selectedKeys}
            expandedKeys={expandedKeys}
            onExpand={keys => setExpandedKeys(keys as string[])}
            onSelect={handleSelect}
            showIcon
            blockNode
          />
        )}
      </div>

      <AddChannelModal open={addChannelOpen} disabled={disabled} onClose={() => setAddChannelOpen(false)} />
      <AddDeviceModal open={addDeviceOpen} disabled={disabled} channelId={selectedChannelId ?? ''} onClose={() => setAddDeviceOpen(false)} />
      <AddTagModal open={addTagOpen} disabled={disabled} deviceId={selectedDeviceId ?? ''} onClose={() => setAddTagOpen(false)} />
    </div>
  );
}
