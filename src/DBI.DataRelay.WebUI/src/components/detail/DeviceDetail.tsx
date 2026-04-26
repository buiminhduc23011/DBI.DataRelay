import { Form, Input, InputNumber, Select, Typography, Divider, message } from 'antd';
import { useEffect } from 'react';
import type { DeviceConfig, DeviceField } from '../../types';
import { PROTOCOL_DEVICE_FIELDS } from '../../types';
import { useProjectStore } from '../../stores/projectStore';
import { apiErrorMessage } from '../../api';

const { Title } = Typography;

interface Props { device: DeviceConfig; channelId: string; disabled?: boolean; }

export function DeviceDetail({ device, channelId, disabled }: Props) {
  const [form] = Form.useForm();
  const updateDevice = useProjectStore(s => s.updateDevice);
  const getChannel = useProjectStore(s => s.getChannel);

  const channel = getChannel(channelId);
  const protocol = channel?.protocol ?? '';
  const siblingDevices = (channel?.devices ?? []).filter(item => item.id !== device.id);
  const visibleFields = new Set<DeviceField>(PROTOCOL_DEVICE_FIELDS[protocol] ?? []);

  useEffect(() => {
    form.setFieldsValue(device);
  }, [device, form]);

  const handleBlur = async () => {
    try {
      await form.validateFields();
    } catch {
      return;
    }
    const values = form.getFieldsValue();
    try {
      await updateDevice(channelId, device.id, values);
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  };

  const validateSlaveIdUnique = (_: unknown, value: number) => {
    if (value == null) return Promise.resolve();
    const taken = siblingDevices.some(item => item.slaveId === value);
    return taken ? Promise.reject(new Error(`Slave ID ${value} already used by another device`)) : Promise.resolve();
  };

  const validateRackSlotUnique = () => ({
    validator: () => {
      const rack = form.getFieldValue('rack');
      const slot = form.getFieldValue('slot');
      if (rack == null || slot == null) return Promise.resolve();
      const taken = siblingDevices.some(item => item.rack === rack && item.slot === slot);
      return taken ? Promise.reject(new Error(`Rack ${rack} / Slot ${slot} already used by another device`)) : Promise.resolve();
    },
  });

  return (
    <div style={{ padding: 12, overflowY: 'auto', height: '100%' }}>
      <Title level={5} style={{ color: '#94a3b8', marginBottom: 12 }}>Device Properties</Title>
      <Form form={form} layout="vertical" size="small" onBlur={handleBlur}>
        <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Required' }]}>
          <Input disabled={disabled} />
        </Form.Item>
        <Form.Item name="manufacturer" label="Manufacturer">
          <Input placeholder="e.g. Siemens" disabled={disabled} />
        </Form.Item>
        <Form.Item name="model" label="Model">
          <Input placeholder="e.g. CPU 1214C" disabled={disabled} />
        </Form.Item>
        <Form.Item label="Tags">
          <Input readOnly value={device.tags.length} style={{ color: 'var(--text-secondary)' }} />
        </Form.Item>

        {visibleFields.has('SlaveId') && (
          <>
            <Divider style={{ margin: '8px 0', borderColor: 'var(--border-color)' }}><span style={{ fontSize: 11, color: '#64748b' }}>Modbus Addressing</span></Divider>
            <Form.Item name="slaveId" label="Slave ID" rules={[{ required: true, message: 'Required' }, { validator: validateSlaveIdUnique }]}>
              <InputNumber min={0} max={255} style={{ width: '100%' }} disabled={disabled} />
            </Form.Item>
          </>
        )}

        {visibleFields.has('Rack') && (
          <>
            <Divider style={{ margin: '8px 0', borderColor: 'var(--border-color)' }}><span style={{ fontSize: 11, color: '#64748b' }}>S7 Addressing</span></Divider>
            <Form.Item name="rack" label="Rack" rules={[validateRackSlotUnique()]}>
              <InputNumber min={0} max={15} style={{ width: '100%' }} disabled={disabled} />
            </Form.Item>
            <Form.Item name="slot" label="Slot" rules={[validateRackSlotUnique()]}>
              <InputNumber min={0} max={15} style={{ width: '100%' }} disabled={disabled} />
            </Form.Item>
            <Form.Item name="plcModel" label="PLC Model">
              <Select disabled={disabled} allowClear placeholder="Select model" onChange={handleBlur} options={[
                { label: 'S7-1200', value: 'S7-1200' },
                { label: 'S7-1500', value: 'S7-1500' },
                { label: 'S7-300', value: 'S7-300' },
                { label: 'S7-400', value: 'S7-400' },
              ]} />
            </Form.Item>
          </>
        )}
      </Form>
    </div>
  );
}
