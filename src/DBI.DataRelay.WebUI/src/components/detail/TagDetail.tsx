import { Form, Input, InputNumber, Select, Switch, Typography, Divider, Tag, message } from 'antd';
import { useEffect } from 'react';
import type { TagConfig } from '../../types';
import { DATA_TYPES, SCALING_TYPES, TAG_ADDRESS_RULES } from '../../types';
import { useProjectStore } from '../../stores/projectStore';
import { apiErrorMessage } from '../../api';

const { Title } = Typography;

interface Props { tag: TagConfig; deviceId: string; disabled?: boolean; }

export function TagDetail({ tag, deviceId, disabled }: Props) {
  const [form] = Form.useForm();
  const updateTag = useProjectStore(s => s.updateTag);
  const project = useProjectStore(s => s.project);

  const parentChannel = project?.channels.find(channel => channel.devices.some(device => device.id === deviceId));
  const protocol = parentChannel?.protocol ?? '';
  const addrRule = TAG_ADDRESS_RULES[protocol];

  useEffect(() => {
    form.setFieldsValue(tag);
  }, [tag, form]);

  const handleBlur = async () => {
    const values = form.getFieldsValue();
    try {
      await updateTag(deviceId, tag.id, values);
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  };

  return (
    <div style={{ padding: 12, overflowY: 'auto', height: '100%' }}>
      <Title level={5} style={{ color: '#94a3b8', marginBottom: 12 }}>Tag Properties</Title>

      <div style={{ background: 'var(--sider-bg)', border: '1px solid var(--border-color)', borderRadius: 6, padding: '8px 12px', marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: '#38bdf8' }}>Config-only view</span>
          <Tag>N/A</Tag>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
          Detailed live tag diagnostics remain out of scope for DataRelay configuration v1.
        </div>
      </div>

      <Form form={form} layout="vertical" size="small" onBlur={handleBlur}>
        <Form.Item name="name" label="Name"><Input disabled={disabled} /></Form.Item>
        <Form.Item
          name="address"
          label="Address"
          rules={[
            { required: true, message: 'Required' },
            ...(addrRule ? [{ pattern: addrRule.pattern, message: `Invalid format. ${addrRule.hint}` }] : []),
          ]}
          extra={addrRule ? <span style={{ fontSize: 11, color: '#64748b' }}>{addrRule.hint}</span> : undefined}
        >
          <Input disabled={disabled} />
        </Form.Item>
        <Form.Item name="dataType" label="Data Type">
          <Select disabled={disabled} options={DATA_TYPES.map(type => ({ label: type, value: type }))} onChange={handleBlur} />
        </Form.Item>
        <Form.Item name="pollingInterval" label="Polling Interval (ms)"><InputNumber min={100} max={60000} step={100} style={{ width: '100%' }} disabled={disabled} /></Form.Item>
        <Divider style={{ margin: '8px 0', borderColor: 'var(--border-color)' }}>Scaling</Divider>
        <Form.Item name="scalingType" label="Scaling Type"><Select disabled={disabled} options={SCALING_TYPES.map(type => ({ label: type, value: type }))} onChange={handleBlur} /></Form.Item>
        <Form.Item name="rawMin" label="Raw Min"><InputNumber style={{ width: '100%' }} disabled={disabled} /></Form.Item>
        <Form.Item name="rawMax" label="Raw Max"><InputNumber style={{ width: '100%' }} disabled={disabled} /></Form.Item>
        <Form.Item name="scaledMin" label="Scaled Min"><InputNumber style={{ width: '100%' }} disabled={disabled} /></Form.Item>
        <Form.Item name="scaledMax" label="Scaled Max"><InputNumber style={{ width: '100%' }} disabled={disabled} /></Form.Item>
        <Form.Item name="clampLow" label="Clamp Low" valuePropName="checked"><Switch onChange={handleBlur} disabled={disabled} /></Form.Item>
        <Form.Item name="clampHigh" label="Clamp High" valuePropName="checked"><Switch onChange={handleBlur} disabled={disabled} /></Form.Item>
      </Form>
    </div>
  );
}
