import { Modal, Form, Input, InputNumber, Select, Divider, message } from 'antd';
import { useProjectStore } from '../../stores/projectStore';
import { PROTOCOL_DEVICE_FIELDS, PROTOCOL_DEVICE_DEFAULTS } from '../../types';
import type { DeviceField } from '../../types';
import { apiErrorMessage } from '../../api';

interface Props { open: boolean; disabled?: boolean; channelId: string; onClose: () => void; }

export function AddDeviceModal({ open, disabled, channelId, onClose }: Props) {
  const [form] = Form.useForm();
  const addDevice = useProjectStore(s => s.addDevice);
  const getChannel = useProjectStore(s => s.getChannel);

  const channel = getChannel(channelId);
  const protocol = channel?.protocol ?? '';
  const existingDevices = channel?.devices ?? [];
  const visibleFields = new Set<DeviceField>(PROTOCOL_DEVICE_FIELDS[protocol] ?? []);
  const defaults = PROTOCOL_DEVICE_DEFAULTS[protocol] ?? {};

  const validateSlaveIdUnique = (_: unknown, value: number) => {
    if (value == null) return Promise.resolve();
    const taken = existingDevices.some(d => d.slaveId === value);
    return taken ? Promise.reject(new Error(`Slave ID ${value} already used in this channel`)) : Promise.resolve();
  };

  const validateRackSlotUnique = () => ({
    validator: () => {
      const rack = form.getFieldValue('rack');
      const slot = form.getFieldValue('slot');
      if (rack == null || slot == null) return Promise.resolve();
      const taken = existingDevices.some(d => d.rack === rack && d.slot === slot);
      return taken ? Promise.reject(new Error(`Rack ${rack} / Slot ${slot} already used in this channel`)) : Promise.resolve();
    },
  });

  const handleOk = async () => {
    const values = await form.validateFields();
    try {
      await addDevice(channelId, {
        name: values.name,
        manufacturer: values.manufacturer ?? '',
        model: values.model ?? '',
        slaveId: values.slaveId ?? 1,
        rack: values.rack ?? 0,
        slot: values.slot ?? 1,
        plcModel: values.plcModel ?? '',
      });
      message.success('Device added');
      form.resetFields();
      onClose();
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  };

  return (
    <Modal title="Add Device" open={open} onOk={handleOk} onCancel={onClose} okButtonProps={{ disabled }} destroyOnClose>
      <Form form={form} layout="vertical" initialValues={defaults}>
        <Form.Item name="name" label="Device Name" rules={[{ required: true, message: 'Please enter device name' }]}>
          <Input placeholder="Device 1" disabled={disabled} />
        </Form.Item>
        <Form.Item name="manufacturer" label="Manufacturer">
          <Input placeholder="e.g. Siemens" disabled={disabled} />
        </Form.Item>
        <Form.Item name="model" label="Model">
          <Input placeholder="e.g. CPU 1214C" disabled={disabled} />
        </Form.Item>

        {visibleFields.has('SlaveId') && (
          <>
            <Divider style={{ margin: '8px 0', borderColor: 'var(--border-color)' }}>
              <span style={{ fontSize: 11, color: '#64748b' }}>Modbus Addressing</span>
            </Divider>
            <Form.Item name="slaveId" label="Slave ID" rules={[{ required: true, message: 'Slave ID is required' }, { validator: validateSlaveIdUnique }]}>
              <InputNumber min={0} max={255} style={{ width: '100%' }} disabled={disabled} />
            </Form.Item>
          </>
        )}

        {visibleFields.has('Rack') && (
          <>
            <Divider style={{ margin: '8px 0', borderColor: 'var(--border-color)' }}>
              <span style={{ fontSize: 11, color: '#64748b' }}>S7 Addressing</span>
            </Divider>
            <Form.Item name="rack" label="Rack" rules={[validateRackSlotUnique()]}>
              <InputNumber min={0} max={15} style={{ width: '100%' }} disabled={disabled} />
            </Form.Item>
            <Form.Item name="slot" label="Slot" rules={[validateRackSlotUnique()]}>
              <InputNumber min={0} max={15} style={{ width: '100%' }} disabled={disabled} />
            </Form.Item>
            <Form.Item name="plcModel" label="PLC Model">
              <Select disabled={disabled} allowClear placeholder="Select model" options={[
                { label: 'S7-1200', value: 'S7-1200' },
                { label: 'S7-1500', value: 'S7-1500' },
                { label: 'S7-300', value: 'S7-300' },
                { label: 'S7-400', value: 'S7-400' },
              ]} />
            </Form.Item>
          </>
        )}
      </Form>
    </Modal>
  );
}
