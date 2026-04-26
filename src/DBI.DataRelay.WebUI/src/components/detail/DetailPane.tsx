import { Empty } from 'antd';
import { useProjectStore } from '../../stores/projectStore';
import { ProjectDetail } from './ProjectDetail';
import { ChannelDetail } from './ChannelDetail';
import { DeviceDetail } from './DeviceDetail';
import { TagDetail } from './TagDetail';

interface Props { disabled?: boolean; }

export function DetailPane({ disabled }: Props) {
  const project = useProjectStore(s => s.project);
  const selectedNodeType = useProjectStore(s => s.selectedNodeType);
  const selectedNodeId = useProjectStore(s => s.selectedNodeId);
  const selectedChannelId = useProjectStore(s => s.selectedChannelId);
  const selectedDeviceId = useProjectStore(s => s.selectedDeviceId);
  const getChannel = useProjectStore(s => s.getChannel);
  const getDevice = useProjectStore(s => s.getDevice);
  const getTag = useProjectStore(s => s.getTag);

  if (!project) return <Empty description="No project loaded" style={{ marginTop: 40 }} />;
  if (selectedNodeType === 'project') return <ProjectDetail project={project} disabled={disabled} />;
  if (selectedNodeType === 'channel' && selectedNodeId) {
    const channel = getChannel(selectedNodeId);
    return channel ? <ChannelDetail channel={channel} disabled={disabled} /> : <Empty description="Channel not found" style={{ marginTop: 40 }} />;
  }
  if (selectedNodeType === 'device' && selectedNodeId && selectedChannelId) {
    const device = getDevice(selectedNodeId);
    return device ? <DeviceDetail device={device} channelId={selectedChannelId} disabled={disabled} /> : <Empty description="Device not found" style={{ marginTop: 40 }} />;
  }
  if (selectedNodeType === 'tag' && selectedNodeId && selectedDeviceId) {
    const tag = getTag(selectedNodeId);
    return tag ? <TagDetail tag={tag} deviceId={selectedDeviceId} disabled={disabled} /> : <Empty description="Tag not found" style={{ marginTop: 40 }} />;
  }
  return <Empty description="Select a node" style={{ marginTop: 40 }} />;
}
