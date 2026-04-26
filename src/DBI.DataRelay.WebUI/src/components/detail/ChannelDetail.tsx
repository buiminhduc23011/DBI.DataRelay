import { Form, Input, InputNumber, Select, Typography, Divider, message } from 'antd';
import { useEffect } from 'react';
import type { ChannelConfig, ChannelField } from '../../types';
import { PROTOCOLS, PROTOCOL_CHANNEL_FIELDS, PROTOCOL_CHANNEL_DEFAULTS } from '../../types';
import { useProjectStore } from '../../stores/projectStore';
import { apiErrorMessage } from '../../api';

const { Title } = Typography;
const IP_PATTERN = /^((25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(25[0-5]|2[0-4]\d|[01]?\d?\d)$/;

interface Props { channel: ChannelConfig; disabled?: boolean; }

export function ChannelDetail({ channel, disabled }: Props) {
  const [form] = Form.useForm();
  const updateChannel = useProjectStore(s => s.updateChannel);

  const protocol = channel.protocol;
  const visibleFields = new Set<ChannelField>(PROTOCOL_CHANNEL_FIELDS[protocol] ?? []);

  useEffect(() => {
    form.setFieldsValue(channel);
  }, [channel, form]);

  const handleBlur = async () => {
    const values = form.getFieldsValue();
    try {
      await updateChannel(channel.id, values);
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  };

  const handleProtocolChange = async (value: string) => {
    const defaults = PROTOCOL_CHANNEL_DEFAULTS[value] ?? {};
    const resetValues = {
      ipAddress: '', port: undefined,
      serialPort: '', baudRate: undefined,
      ...defaults,
      protocol: value,
    };
    form.setFieldsValue(resetValues);
    try {
      await updateChannel(channel.id, resetValues);
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  };

  return (
    <div style={{ padding: 12, overflowY: 'auto', height: '100%' }}>
      <Title level={5} style={{ color: '#94a3b8', marginBottom: 12 }}>Channel Properties</Title>
      <Form form={form} layout="vertical" size="small" onBlur={handleBlur}>
        <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Required' }]}>
          <Input disabled={disabled} />
        </Form.Item>
        <Form.Item name="protocol" label="Protocol">
          <Select disabled={disabled} options={PROTOCOLS.map(p => ({ label: p, value: p }))} onChange={handleProtocolChange} />
        </Form.Item>

        {visibleFields.has('IpAddress') && (
          <>
            <Divider style={{ margin: '8px 0', borderColor: 'var(--border-color)' }}><span style={{ fontSize: 11, color: '#64748b' }}>TCP Settings</span></Divider>
            <Form.Item name="ipAddress" label="IP Address" rules={[{ required: true, message: 'Required' }, { pattern: IP_PATTERN, message: 'Invalid IP (e.g. 192.168.1.1)' }]}>
              <Input placeholder="192.168.1.1" disabled={disabled} />
            </Form.Item>
            <Form.Item name="port" label="Port" rules={[{ required: true, message: 'Required' }]}>
              <InputNumber min={1} max={65535} style={{ width: '100%' }} disabled={disabled} />
            </Form.Item>
          </>
        )}

        {visibleFields.has('SerialPort') && (
          <>
            <Divider style={{ margin: '8px 0', borderColor: 'var(--border-color)' }}><span style={{ fontSize: 11, color: '#64748b' }}>Serial Settings</span></Divider>
            <Form.Item name="serialPort" label="Serial Port" rules={[{ required: true, message: 'Required (e.g. COM3)' }]}>
              <Input placeholder="COM3" disabled={disabled} />
            </Form.Item>
            <Form.Item name="baudRate" label="Baud Rate" rules={[{ required: true }]}>
              <Select disabled={disabled} options={[9600, 19200, 38400, 57600, 115200].map(v => ({ label: String(v), value: v }))} />
            </Form.Item>
          </>
        )}
      </Form>
    </div>
  );
}
