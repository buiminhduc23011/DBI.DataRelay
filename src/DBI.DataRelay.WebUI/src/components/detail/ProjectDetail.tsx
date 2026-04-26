import { Form, Input, Typography, Statistic, Row, Col, message } from 'antd';
import { useEffect } from 'react';
import type { ProjectConfig } from '../../types';
import { useProjectStore } from '../../stores/projectStore';
import { apiErrorMessage } from '../../api';

const { Title } = Typography;

interface Props { project: ProjectConfig; disabled?: boolean; }

export function ProjectDetail({ project, disabled }: Props) {
  const [form] = Form.useForm();
  const updateProject = useProjectStore(s => s.updateProject);

  useEffect(() => {
    form.setFieldsValue({ projectName: project.projectName });
  }, [project.projectName, form]);

  const handleBlur = async () => {
    const values = form.getFieldsValue();
    if (values.projectName && values.projectName !== project.projectName) {
      try {
        await updateProject({ projectName: values.projectName });
      } catch (err) {
        message.error(apiErrorMessage(err));
      }
    }
  };

  const totalChannels = project.channels.length;
  const totalDevices = project.channels.reduce((sum, channel) => sum + channel.devices.length, 0);
  const totalTags = project.channels.reduce((sum, channel) => sum + channel.devices.reduce((deviceSum, device) => deviceSum + device.tags.length, 0), 0);

  return (
    <div style={{ padding: 12, overflowY: 'auto', height: '100%' }}>
      <Title level={5} style={{ color: '#94a3b8', marginBottom: 12 }}>Project Properties</Title>
      <Form form={form} layout="vertical" size="small" onBlur={handleBlur}>
        <Form.Item name="projectName" label="Project Name" rules={[{ required: true, message: 'Project name is required' }]}>
          <Input placeholder="DBI DataRelay Project" disabled={disabled} />
        </Form.Item>
      </Form>

      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={8}><Statistic title="Channels" value={totalChannels} valueStyle={{ fontSize: 20 }} /></Col>
        <Col span={8}><Statistic title="Devices" value={totalDevices} valueStyle={{ fontSize: 20 }} /></Col>
        <Col span={8}><Statistic title="Tags" value={totalTags} valueStyle={{ fontSize: 20 }} /></Col>
      </Row>
    </div>
  );
}
