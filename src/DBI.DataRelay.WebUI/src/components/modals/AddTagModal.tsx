import { Modal, Form, Input, Select, InputNumber, message } from 'antd';
import { useProjectStore } from '../../stores/projectStore';
import { DATA_TYPES, TAG_ADDRESS_RULES } from '../../types';
import { apiErrorMessage } from '../../api';

interface Props { open: boolean; disabled?: boolean; deviceId: string; onClose: () => void; }

export function AddTagModal({ open, disabled, deviceId, onClose }: Props) {
  const [form] = Form.useForm();
  const addTag = useProjectStore(s => s.addTag);
  const project = useProjectStore(s => s.project);

  const parentChannel = project?.channels.find(channel => channel.devices.some(device => device.id === deviceId));
  const protocol = parentChannel?.protocol ?? '';
  const addrRule = TAG_ADDRESS_RULES[protocol];

  const handleOk = async () => {
    const values = await form.validateFields();
    try {
      await addTag(deviceId, {
        name: values.name,
        address: values.address,
        dataType: values.dataType,
        pollingInterval: values.pollingInterval ?? 1000,
        scalingType: 'None',
        rawMin: 0, rawMax: 100,
        scaledMin: 0, scaledMax: 100,
        clampLow: false, clampHigh: false,
      });
      message.success('Tag added');
      form.resetFields();
      onClose();
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  };

  return (
    <Modal title="Add Tag" open={open} onOk={handleOk} onCancel={onClose} okButtonProps={{ disabled }} destroyOnClose>
      <Form form={form} layout="vertical" initialValues={{ dataType: 'Int16', pollingInterval: 1000 }}>
        <Form.Item name="name" label="Tag Name" rules={[{ required: true }]}>
          <Input placeholder="Tag1" disabled={disabled} />
        </Form.Item>
        <Form.Item
          name="address"
          label="Address"
          rules={[
            { required: true, message: 'Address is required' },
            ...(addrRule ? [{ pattern: addrRule.pattern, message: `Invalid address format. ${addrRule.hint}` }] : []),
          ]}
          extra={addrRule ? <span style={{ fontSize: 11, color: '#64748b' }}>{addrRule.hint}</span> : undefined}
        >
          <Input placeholder={addrRule?.hint ?? 'Address'} disabled={disabled} />
        </Form.Item>
        <Form.Item name="dataType" label="Data Type">
          <Select disabled={disabled} options={DATA_TYPES.map(type => ({ label: type, value: type }))} />
        </Form.Item>
        <Form.Item name="pollingInterval" label="Polling Interval (ms)">
          <InputNumber min={100} max={60000} step={100} style={{ width: '100%' }} disabled={disabled} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
