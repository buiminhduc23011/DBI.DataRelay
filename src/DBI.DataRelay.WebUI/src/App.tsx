import { useCallback, useEffect, useMemo, useState } from 'react';
import { Allotment } from 'allotment';
import 'allotment/dist/style.css';
import {
  Badge,
  Button,
  App as AntAppContext,
  Dropdown,
  Empty,
  Form,
  Input,
  Layout,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  Upload,
  type MenuProps,
  type TableColumnsType,
} from 'antd';
import {
  ApiOutlined,
  ArrowRightOutlined,
  DashboardOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  ExportOutlined,
  FileAddOutlined,
  FolderOpenOutlined,
  ImportOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SettingOutlined,
  SwapOutlined,
  TagsOutlined,
  ClusterOutlined,
  CodeOutlined,
} from '@ant-design/icons';
import { api, apiErrorMessage, projectApi } from './api';
import { DetailPane } from './components/detail/DetailPane';
import { EventLogTable } from './components/eventlog/EventLogTable';
import { TagListTable } from './components/taglist/TagListTable';
import { ProjectTree } from './components/tree/ProjectTree';
import { useProjectStore } from './stores/projectStore';
import type {
  DataTransferDto,
  FlatTag,
  ProjectConfig,
  RuntimeStatusDto,
} from './types';

const { Text } = Typography;

type TabKey = 'dashboard' | 'configuration' | 'datatransfer';

function flattenTags(project: ProjectConfig | null): FlatTag[] {
  if (!project?.channels) return [];

  const rows: FlatTag[] = [];
  for (const channel of project.channels) {
    for (const device of channel.devices ?? []) {
      for (const tag of device.tags ?? []) {
        rows.push({
          key: tag.id,
          path: `${channel.name}.${device.name}.${tag.name}`,
          channel: channel.name,
          device: device.name,
          tag: tag.name,
          protocol: channel.protocol,
          address: tag.address,
          dataType: tag.dataType,
          pollingInterval: tag.pollingInterval,
        });
      }
    }
  }

  return rows;
}

function statusBadge(status: RuntimeStatusDto | null) {
  const running = Boolean(status?.isRunning);
  return (
    <Badge
      className={running ? 'status-running' : undefined}
      status={running ? 'processing' : 'default'}
      text={running ? 'Runtime Running' : 'Runtime Stopped'}
    />
  );
}

function transferStatusTag(status: string) {
  if (status === 'Active') return <Tag color="success">Active</Tag>;
  if (status === 'SourceBad') return <Tag color="warning">Source Bad</Tag>;
  if (status === 'Disabled') return <Tag>Disabled</Tag>;
  return <Tag color="error">{status}</Tag>;
}

function MetricCard({
  label,
  value,
  foot,
}: {
  label: string;
  value: string | number;
  foot: string;
}) {
  return (
    <div className="metric-card">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot">{foot}</div>
    </div>
  );
}

function TagSelector({
  tags,
  value,
  onChange,
  placeholder,
}: {
  tags: FlatTag[];
  value?: string;
  onChange?: (value: string) => void;
  placeholder: string;
}) {
  const options = tags.map(tag => ({
    value: tag.path,
    label: (
      <div>
        <div>{tag.path}</div>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {tag.protocol} | {tag.address} | {tag.dataType}
        </Text>
      </div>
    ),
  }));

  return (
    <Select
      value={value}
      onChange={onChange}
      showSearch
      placeholder={placeholder}
      options={options}
      filterOption={(input, option) =>
        String(option?.value ?? '').toLowerCase().includes(input.toLowerCase())
      }
      notFoundContent="No tags"
    />
  );
}

export function DashboardApp() {
  const { message } = AntAppContext.useApp();
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [status, setStatus] = useState<RuntimeStatusDto | null>(null);
  const [project, setProject] = useState<ProjectConfig | null>(null);
  const [rules, setRules] = useState<DataTransferDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<DataTransferDto | null>(null);
  const [submittingRule, setSubmittingRule] = useState(false);
  const [form] = Form.useForm();
  const configProject = useProjectStore(state => state.project);
  const setConfigProject = useProjectStore(state => state.setProject);

  const activeProject = configProject ?? project;
  const configurationDisabled = Boolean(status?.isRunning);
  const tags = useMemo(() => flattenTags(activeProject), [activeProject]);
  const channelCount = activeProject?.channels?.length ?? 0;
  const deviceCount = activeProject?.channels?.reduce((sum, ch) => sum + (ch.devices?.length ?? 0), 0) ?? 0;
  const activeRuleCount = rules.filter(rule => rule.enabled).length;

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [nextStatus, nextProject, nextRules] = await Promise.all([
        api.status(),
        api.project(),
        api.transfers(),
      ]);
      setStatus(nextStatus);
      setProject(nextProject);
      setConfigProject(nextProject);
      setRules(nextRules);
    } catch (error) {
      message.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [message, setConfigProject]);

  useEffect(() => {
    if (configProject) {
      setProject(configProject);
    }
  }, [configProject]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        const [nextStatus, nextRules] = await Promise.all([api.status(), api.transfers()]);
        setStatus(nextStatus);
        setRules(nextRules);
      } catch {
        // keep last known state during transient backend restarts
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  const handleLoadProject = async () => {
    try {
      await api.loadProject();
      await loadAll();
      message.success('Project loaded');
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const handleSaveProject = async () => {
    try {
      const result = await api.saveProject();
      message.success(`Saved: ${result.filePath}`);
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const handleNewProject = () => {
    Modal.confirm({
      title: 'New Project',
      content: 'Create a new empty project? Current unsaved changes will be replaced.',
      okText: 'New Project',
      onOk: async () => {
        try {
          const nextProject = await projectApi.newProject();
          setProject(nextProject);
          setConfigProject(nextProject);
          setRules([]);
          message.success('New project created');
        } catch (error) {
          message.error(apiErrorMessage(error));
        }
      },
    });
  };

  const handleStart = async () => {
    try {
      await api.start();
      await loadAll();
      message.success('Runtime started');
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const handleStop = async () => {
    try {
      await api.stop();
      await loadAll();
      message.success('Runtime stopped');
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const handleExportProject = async () => {
    try {
      const blob = await projectApi.exportProject();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'DBI_DataRelay_Project.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const openCreateRule = () => {
    setEditingRule(null);
    form.resetFields();
    form.setFieldsValue({
      transferMode: 'OnChange',
      writeOnlyWhenGood: true,
      enabled: true,
    });
    setRuleModalOpen(true);
  };

  const openEditRule = (rule: DataTransferDto) => {
    setEditingRule(rule);
    form.setFieldsValue({
      name: rule.name,
      sourceTag: rule.displaySourcePath,
      targetTag: rule.displayTargetPath,
      transferMode: rule.transferMode,
      writeOnlyWhenGood: rule.writeOnlyWhenGood,
      enabled: rule.enabled,
      description: rule.description,
    });
    setRuleModalOpen(true);
  };

  const submitRule = async () => {
    try {
      const values = await form.validateFields();
      setSubmittingRule(true);
      if (editingRule) {
        await api.updateTransfer(editingRule.id, values);
        message.success('Rule updated');
      } else {
        await api.createTransfer(values);
        message.success('Rule created');
      }
      setRuleModalOpen(false);
      await loadAll();
    } catch (error) {
      if (error instanceof Error || typeof error === 'object') {
        message.error(apiErrorMessage(error));
      }
    } finally {
      setSubmittingRule(false);
    }
  };

  const toggleRule = async (rule: DataTransferDto, enabled: boolean) => {
    try {
      await api.updateTransfer(rule.id, { enabled });
      setRules(current => current.map(item => (item.id === rule.id ? { ...item, enabled } : item)));
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const deleteRule = async (rule: DataTransferDto) => {
    try {
      await api.deleteTransfer(rule.id);
      setRules(current => current.filter(item => item.id !== rule.id));
      message.success('Rule deleted');
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  const transferColumns: TableColumnsType<DataTransferDto> = [
    {
      title: 'Status',
      dataIndex: 'status',
      width: 110,
      render: transferStatusTag,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      width: 180,
      render: (name: string, rule) => (
        <Space>
          <SwapOutlined style={{ color: '#38bdf8' }} />
          <Text strong>{name}</Text>
          {!rule.enabled && <Text type="secondary">(off)</Text>}
        </Space>
      ),
    },
    {
      title: 'Source',
      dataIndex: 'displaySourcePath',
      ellipsis: true,
      render: (path: string) => <Text code className="tag-path">{path}</Text>,
    },
    {
      title: '',
      width: 42,
      render: () => <ArrowRightOutlined style={{ color: '#38bdf8' }} />,
    },
    {
      title: 'Target',
      dataIndex: 'displayTargetPath',
      ellipsis: true,
      render: (path: string) => <Text code className="tag-path">{path}</Text>,
    },
    {
      title: 'Mode',
      dataIndex: 'transferMode',
      width: 120,
      render: (mode: string) => (
        <Badge color={mode === 'OnChange' ? '#22c55e' : '#38bdf8'} text={mode} />
      ),
    },
    {
      title: 'Enabled',
      width: 88,
      render: (_, rule) => (
        <Switch size="small" checked={rule.enabled} onChange={checked => toggleRule(rule, checked)} />
      ),
    },
    {
      title: '',
      width: 92,
      render: (_, rule) => (
        <Space size={6}>
          <Tooltip title="Edit">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEditRule(rule)} />
          </Tooltip>
          <Popconfirm title={`Delete ${rule.name}?`} onConfirm={() => deleteRule(rule)}>
            <Tooltip title="Delete">
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const uploadProps = {
    showUploadList: false,
    accept: '.json,application/json',
    beforeUpload: async (file: File) => {
      Modal.confirm({
        title: 'Import Project',
        content: `Import "${file.name}" and replace the current project configuration?`,
        okText: 'Import',
        onOk: async () => {
          try {
            const nextProject = await projectApi.importProjectFile(file);
            setProject(nextProject);
            setConfigProject(nextProject);
            await loadAll();
            message.success('Project imported');
          } catch (error) {
            message.error(apiErrorMessage(error));
          }
        },
      });
      return false;
    },
  };

  const projectMenuItems: MenuProps['items'] = [
    {
      key: 'new',
      icon: <FileAddOutlined />,
      label: 'New Project',
      disabled: configurationDisabled,
      onClick: handleNewProject,
    },
    {
      key: 'import',
      icon: <ImportOutlined />,
      disabled: configurationDisabled,
      label: (
        <Upload {...uploadProps}>
          <div>Import JSON...</div>
        </Upload>
      ),
    },
    {
      key: 'export',
      icon: <ExportOutlined />,
      label: 'Export as JSON',
      onClick: handleExportProject,
    },
    { type: 'divider' },
    {
      key: 'load',
      icon: <FolderOpenOutlined />,
      label: 'Revert from disk',
      disabled: configurationDisabled,
      onClick: handleLoadProject,
    },
  ];

  return (
    <Layout className="app-shell">
      <header className="app-header">
        <Space size={10}>
          <img src="/logo.svg" alt="DBI" style={{ width: 32, height: 32 }} />
          <div>
            <Text strong style={{ fontSize: 16 }}>DBI DataRelay</Text>
            <div className="muted" style={{ fontSize: 12 }}>Runtime node</div>
          </div>
        </Space>
        <Space size={6} wrap>
          <Button
            size="small"
            type="primary"
            icon={<PlayCircleOutlined />}
            disabled={Boolean(status?.isRunning)}
            onClick={handleStart}
            style={{ background: status?.isRunning ? undefined : '#15803d' }}
          >
            Start
          </Button>
          <Button
            size="small"
            danger
            icon={<PauseCircleOutlined />}
            disabled={!status?.isRunning}
            onClick={handleStop}
          >
            Stop
          </Button>
          <span className="header-separator" />
          <Dropdown menu={{ items: projectMenuItems }} placement="bottomRight" arrow>
            <Button size="small" loading={loading}>
              Project <DownOutlined />
            </Button>
          </Dropdown>
          <Button size="small" type="primary" icon={<SaveOutlined />} onClick={handleSaveProject}>
            Save
          </Button>
          <Tooltip title="Refresh">
            <Button size="small" icon={<ReloadOutlined />} onClick={loadAll} loading={loading} />
          </Tooltip>
        </Space>
      </header>

      <div className="tab-strip">
        <Tabs
          activeKey={activeTab}
          onChange={key => setActiveTab(key as TabKey)}
          size="small"
          style={{ marginBottom: 0 }}
          items={[
            { key: 'dashboard', label: <span><DashboardOutlined /> Dashboard</span> },
            { key: 'configuration', label: <span><SettingOutlined /> Configuration</span> },
            { key: 'datatransfer', label: <span><SwapOutlined /> Data Transfer</span> },
          ]}
        />
      </div>

      <Layout.Content style={{ overflow: 'hidden' }}>
        {activeTab === 'dashboard' && (
          <div className="page">
            <div className="metric-grid">
              <MetricCard label="Runtime" value={status?.isRunning ? 'Running' : 'Stopped'} foot={status?.projectFilePath ?? '-'} />
              <MetricCard label="Channels" value={channelCount} foot={`${deviceCount} devices`} />
              <MetricCard label="Tags" value={tags.length} foot={`${status?.totalTags ?? 0} registered at runtime`} />
              <MetricCard label="Transfer Rules" value={rules.length} foot={`${activeRuleCount} enabled`} />
            </div>

            <div className="panel">
              <div className="panel-head">
                <Space>
                  <SwapOutlined style={{ color: '#38bdf8' }} />
                  <Text strong>Active Relay Map</Text>
                </Space>
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreateRule}>New Rule</Button>
              </div>
              <div className="panel-body">
                <Table
                  rowKey="id"
                  size="small"
                  loading={loading}
                  dataSource={rules}
                  columns={transferColumns}
                  pagination={{ pageSize: 8, hideOnSinglePage: true }}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No transfer rules" /> }}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'configuration' && (
          <div className="configuration-workspace">
            <Allotment defaultSizes={[280, 1160]}>
              <Allotment.Pane minSize={220} preferredSize={280}>
                <aside className="configuration-tree">
                  <ProjectTree disabled={configurationDisabled} />
                </aside>
              </Allotment.Pane>
              <Allotment.Pane minSize={620}>
                <main className="configuration-main">
                  <Allotment vertical defaultSizes={[72, 28]}>
                    <Allotment.Pane minSize={260}>
                      <div className="configuration-top">
                        <Allotment defaultSizes={[68, 32]}>
                          <Allotment.Pane minSize={360}>
                            <section className="configuration-tags">
                              <TagListTable disabled={configurationDisabled} />
                            </section>
                          </Allotment.Pane>
                          <Allotment.Pane minSize={280} preferredSize={380}>
                            <section className="configuration-detail">
                              <DetailPane disabled={configurationDisabled} />
                            </section>
                          </Allotment.Pane>
                        </Allotment>
                      </div>
                    </Allotment.Pane>
                    <Allotment.Pane minSize={120} preferredSize={220}>
                      <section className="configuration-log">
                        <EventLogTable />
                      </section>
                    </Allotment.Pane>
                  </Allotment>
                </main>
              </Allotment.Pane>
            </Allotment>
          </div>
        )}

        {activeTab === 'datatransfer' && (
          <div className="page">
            <div className="panel">
              <div className="panel-head">
                <Space>
                  <SwapOutlined style={{ color: '#38bdf8' }} />
                  <Text strong>Data Transfer</Text>
                  <Text type="secondary">({rules.length})</Text>
                </Space>
                <Space>
                  <Button icon={<ReloadOutlined />} onClick={loadAll} loading={loading} />
                  <Button type="primary" icon={<PlusOutlined />} onClick={openCreateRule}>New Rule</Button>
                </Space>
              </div>
              <div className="panel-body">
                <Table
                  rowKey="id"
                  size="small"
                  loading={loading}
                  dataSource={rules}
                  columns={transferColumns}
                  pagination={{ pageSize: 20, hideOnSinglePage: true }}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No transfer rules" /> }}
                />
              </div>
            </div>
          </div>
        )}
      </Layout.Content>

      <Modal
        title={editingRule ? `Edit ${editingRule.name}` : 'New Transfer Rule'}
        open={ruleModalOpen}
        onCancel={() => setRuleModalOpen(false)}
        onOk={submitRule}
        okText={editingRule ? 'Update' : 'Create'}
        confirmLoading={submittingRule}
        width={640}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Name is required' }]}>
            <Input placeholder="Line1_Temp_To_Buffer" />
          </Form.Item>

          <Space style={{ width: '100%' }} align="start" size={12}>
            <Form.Item
              name="sourceTag"
              label="Source"
              rules={[{ required: true, message: 'Source tag is required' }]}
              style={{ flex: 1 }}
            >
              <TagSelector tags={tags} placeholder="Select source tag" />
            </Form.Item>
            <ArrowRightOutlined style={{ marginTop: 36, color: '#38bdf8' }} />
            <Form.Item
              name="targetTag"
              label="Target"
              rules={[{ required: true, message: 'Target tag is required' }]}
              style={{ flex: 1 }}
            >
              <TagSelector tags={tags} placeholder="Select target tag" />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} align="start" size={16}>
            <Form.Item name="transferMode" label="Mode" style={{ flex: 1 }}>
              <Select
                options={[
                  { value: 'OnChange', label: 'OnChange' },
                  { value: 'Continuous', label: 'Continuous' },
                ]}
              />
            </Form.Item>
            <Form.Item name="writeOnlyWhenGood" label="Good quality only" valuePropName="checked">
              <Switch />
            </Form.Item>
            {editingRule && (
              <Form.Item name="enabled" label="Enabled" valuePropName="checked">
                <Switch />
              </Form.Item>
            )}
          </Space>

          <Form.Item name="description" label="Description">
            <Input maxLength={200} />
          </Form.Item>
        </Form>
        </Modal>
      <footer className="app-status-bar">
        <Space size={16} className="status-left">
          <span className="status-item">
            <TagsOutlined style={{ marginRight: 4 }} />
            Tags: {status?.totalTags ?? 0}
          </span>
          <span className="status-item">
            <ClusterOutlined style={{ marginRight: 4 }} />
            Connected Devices: {status?.connectedDevices ?? 0}
          </span>
          <span className="status-item">
            Project: {status?.projectFilePath ?? '-'}
          </span>
        </Space>
        <Space size={10} className="status-right" split={<span className="status-split">|</span>}>
          <span className="runtime-inline-status">
            <span className={status?.isRunning ? 'runtime-dot running' : 'runtime-dot'} />
            Runtime {status?.isRunning ? 'Running' : 'Stopped'}
          </span>
          <Tooltip title="DBI DataRelay">
            <span className="status-item">
              <CodeOutlined style={{ marginRight: 4 }} />
              DBI DataRelay
            </span>
          </Tooltip>
        </Space>
      </footer>
    </Layout>
  );
}
