import { Modal, Form, Input, Select, InputNumber, message } from 'antd';
import { useState } from 'react';
import { useProjectStore } from '../../stores/projectStore';
import { PROTOCOLS, PROTOCOL_CHANNEL_FIELDS, PROTOCOL_CHANNEL_DEFAULTS } from '../../types';
import type { ChannelField } from '../../types';
import { apiErrorMessage } from '../../api';

const IP_PATTERN = /^((25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(25[0-5]|2[0-4]\d|[01]?\d?\d)$/;

interface Props { open: boolean; disabled?: boolean; onClose: () => void; }

export function AddChannelModal({ open, disabled, onClose }: Props) {
  const [form] = Form.useForm();
  const addChannel = useProjectStore(s => s.addChannel);
  const [protocol, setProtocol] = useState<string>('ModbusTCP');

  const visibleFields = new Set<ChannelField>(PROTOCOL_CHANNEL_FIELDS[protocol] ?? []);

  const handleProtocolChange = (value: string) => {
    setProtocol(value);
    const defaults = PROTOCOL_CHANNEL_DEFAULTS[value] ?? {};
    form.setFieldsValue({
      ipAddress: '', port: undefined,
      serialPort: '', baudRate: undefined,
      ...defaults,
      protocol: value,
    });
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    try {
      await addChannel({
        name: values.name,
        protocol: values.protocol,
        ipAddress: values.ipAddress ?? '',
        port: values.port ?? 502,
        serialPort: values.serialPort ?? '',
        baudRate: values.baudRate ?? 9600,
      });
      message.success('Channel added');
      form.resetFields();
      setProtocol('ModbusTCP');
      onClose();
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  };

  const handleCancel = () => {
    form.resetFields();
    setProtocol('ModbusTCP');
    onClose();
  };

  return (
    <Modal title="Add Channel" open={open} onOk={handleOk} onCancel={handleCancel} width={480} okButtonProps={{ disabled }} destroyOnClose>
      <Form form={form} layout="vertical" initialValues={{ protocol: 'ModbusTCP', ...PROTOCOL_CHANNEL_DEFAULTS.ModbusTCP }}>
        <Form.Item name="name" label="Channel Name" rules={[{ required: true, message: 'Please enter channel name' }]}>
          <Input placeholder="Channel 1" disabled={disabled} />
        </Form.Item>
        <Form.Item name="protocol" label="Protocol" rules={[{ required: true }]}>
          <Select disabled={disabled} options={PROTOCOLS.map(p => ({ label: p, value: p }))} onChange={handleProtocolChange} />
        </Form.Item>

        {visibleFields.has('IpAddress') && (
          <Form.Item
            name="ipAddress"
            label="IP Address"
            rules={[
              { required: true, message: 'Please enter IP address' },
              { pattern: IP_PATTERN, message: 'Invalid IP address format' },
            ]}
          >
            <Input placeholder="192.168.1.1" disabled={disabled} />
          </Form.Item>
        )}
        {visibleFields.has('Port') && (
          <Form.Item name="port" label="Port" rules={[{ required: true, message: 'Please enter port' }]}>
            <InputNumber min={1} max={65535} style={{ width: '100%' }} disabled={disabled} />
          </Form.Item>
        )}

        {visibleFields.has('SerialPort') && (
          <Form.Item name="serialPort" label="Serial Port" rules={[{ required: true, message: 'Please enter serial port (e.g. COM3)' }]}>
            <Input placeholder="COM3" disabled={disabled} />
          </Form.Item>
        )}
        {visibleFields.has('BaudRate') && (
          <Form.Item name="baudRate" label="Baud Rate" rules={[{ required: true }]}>
            <Select disabled={disabled} options={[9600, 19200, 38400, 57600, 115200].map(v => ({ label: String(v), value: v }))} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
