import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Empty, Input, Select, Space, Table, Tag, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ClearOutlined, SearchOutlined, VerticalAlignBottomOutlined } from '@ant-design/icons';
import { apiErrorMessage, logApi } from '../../api';
import type { LogEntryDto } from '../../types';

const TYPE_COLORS: Record<string, string> = {
  Info: 'blue',
  Warning: 'warning',
  Error: 'error',
  Success: 'success',
};

const ROW_COLORS: Record<string, string> = {
  Error: 'rgba(255, 77, 79, 0.08)',
  Warning: 'rgba(250, 173, 20, 0.08)',
};

const TYPE_OPTIONS = [
  { label: 'All Types', value: '' },
  { label: 'Info', value: 'Info' },
  { label: 'Success', value: 'Success' },
  { label: 'Warning', value: 'Warning' },
  { label: 'Error', value: 'Error' },
];

const columns: ColumnsType<LogEntryDto & { key: number }> = [
  {
    title: 'Time',
    dataIndex: 'timestamp',
    width: 110,
    render: (value: string) => <span className="event-log-time">{value}</span>,
  },
  {
    title: 'Type',
    dataIndex: 'type',
    width: 95,
    render: (value: string) => <Tag color={TYPE_COLORS[value] ?? 'default'}>{value}</Tag>,
  },
  {
    title: 'Source',
    dataIndex: 'source',
    width: 130,
    ellipsis: true,
    render: (value: string) => <span className="muted">{value}</span>,
  },
  {
    title: 'Message',
    dataIndex: 'message',
    ellipsis: true,
  },
];

export function EventLogTable() {
  const [entries, setEntries] = useState<LogEntryDto[]>([]);
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const tableWrapRef = useRef<HTMLDivElement>(null);

  const loadEntries = async () => {
    try {
      setEntries(await logApi.getAll());
    } catch {
      // Keep the last known log list during backend restarts.
    }
  };

  useEffect(() => {
    loadEntries();
    const timer = window.setInterval(loadEntries, 2000);
    return () => window.clearInterval(timer);
  }, []);

  const filtered = useMemo(() => {
    return entries.filter(entry => {
      if (typeFilter && entry.type !== typeFilter) return false;
      if (!searchText) return true;
      const query = searchText.toLowerCase();
      return entry.message.toLowerCase().includes(query) ||
        entry.source.toLowerCase().includes(query);
    });
  }, [entries, searchText, typeFilter]);

  useEffect(() => {
    if (!autoScroll) return;
    const tableBody = tableWrapRef.current?.querySelector('.ant-table-body');
    if (tableBody) tableBody.scrollTop = tableBody.scrollHeight;
  }, [filtered.length, autoScroll]);

  const handleClear = async () => {
    try {
      await logApi.clear();
      setEntries([]);
    } catch (error) {
      message.error(apiErrorMessage(error));
    }
  };

  return (
    <div className="event-log-shell">
      <div className="event-log-toolbar">
        <span className="muted">Event Log ({filtered.length}/{entries.length})</span>
        <Space size={4}>
          <Select
            size="small"
            value={typeFilter}
            options={TYPE_OPTIONS}
            onChange={setTypeFilter}
            style={{ width: 116 }}
          />
          <Input
            size="small"
            placeholder="Search..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={event => setSearchText(event.target.value)}
            allowClear
            style={{ width: 180 }}
          />
          <Tooltip title={autoScroll ? 'Auto-scroll ON' : 'Auto-scroll OFF'}>
            <Button
              size="small"
              icon={<VerticalAlignBottomOutlined />}
              type={autoScroll ? 'primary' : 'default'}
              onClick={() => setAutoScroll(value => !value)}
            />
          </Tooltip>
          <Button size="small" danger icon={<ClearOutlined />} onClick={handleClear}>
            Clear
          </Button>
        </Space>
      </div>
      <div ref={tableWrapRef} className="event-log-table">
        <Table
          rowKey="key"
          size="small"
          pagination={false}
          columns={columns}
          dataSource={filtered.map((entry, index) => ({ ...entry, key: index }))}
          scroll={{ y: 'calc(100% - 40px)' }}
          onRow={record => ({
            style: { background: ROW_COLORS[record.type] || undefined },
          })}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="No events yet - events appear when DataRelay runs or configuration changes"
              />
            ),
          }}
        />
      </div>
    </div>
  );
}
