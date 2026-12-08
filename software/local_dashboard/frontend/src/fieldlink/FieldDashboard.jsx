import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import GatewayDialog from './GatewayDialog';
import {
  SearchOutlined,
  SettingsInputAntennaOutlined,
  TuneOutlined,
  BatteryChargingFullOutlined,
  WaterDropOutlined,
  ThermostatOutlined,
  SpeedOutlined,
  OpenInNewOutlined,
  DownloadOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
  ViewSidebarOutlined,
  ListOutlined,
  TimelineOutlined,
  ContentCopyOutlined,
  CheckOutlined,
  LocationOnOutlined,
} from '@mui/icons-material';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import FieldMap from './FieldMap';

const fmt = (v, d = 1) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : '—');
const timeAgo = (time, now) => {
  if (!time) return 'Never';
  const diff = Math.max(0, now - time);
  if (diff < 3000) return 'Just now';
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

function SignalBars({ rssi }) {
  const level = typeof rssi !== 'number' ? 0 : rssi > -80 ? 4 : rssi > -95 ? 3 : rssi > -108 ? 2 : 1;
  return (
    <span className="signal-bars" title={typeof rssi === 'number' ? `${rssi.toFixed(0)} dBm` : 'No signal'}>
      {[1, 2, 3, 4].map((bar) => (
        <i key={bar} className={bar <= level ? 'lit' : ''} />
      ))}
    </span>
  );
}

const definitions = {
  Environment: [
    ['temperature', 'Temperature', '°C', '#10b981', 'env'],
    ['humidity', 'Humidity', '%', '#0ea5e9', 'env'],
    ['pressure', 'Pressure', 'hPa', '#f59e0b', 'env'],
  ],
  Motion: [
    ['accelX', 'Accel X', 'g', '#10b981', 'imu'],
    ['accelY', 'Accel Y', 'g', '#0ea5e9', 'imu'],
    ['accelZ', 'Accel Z', 'g', '#f59e0b', 'imu'],
    ['gyroX', 'Gyro X', '°/s', '#10b981', 'imu'],
    ['gyroY', 'Gyro Y', '°/s', '#0ea5e9', 'imu'],
    ['gyroZ', 'Gyro Z', '°/s', '#f59e0b', 'imu'],
  ],
  Power: [['batteryVoltage', 'Battery Voltage', 'V', '#10b981', 'health']],
  Signal: [
    ['rssi', 'RSSI', 'dBm', '#0ea5e9', null],
    ['snr', 'SNR', 'dB', '#10b981', null],
  ],
  Audio: [
    ['micRms', 'Mic RMS', 'PCM', '#8b5cf6', 'health'],
    ['micPeak', 'Mic Peak', 'PCM', '#f59e0b', 'health'],
  ],
};

function Metric({ label, value, unit, icon: Icon, note }) {
  return (
    <div className="metric">
      <div className="metric-label">
        {Icon && <Icon fontSize="small" />}
        <span>{label}</span>
      </div>
      <strong>
        {value}
        <small>{value !== '—' && unit}</small>
      </strong>
      {note && <span className="metric-note">{note}</span>}
    </div>
  );
}

function SensorChart({ rows, definition }) {
  const [key, title, unit, color, type] = definition;
  const gradId = `grad-${key}`;
  const data = rows
    .filter((r) => (type ? r.type === type : r.attributes[key] !== undefined))
    .map((r) => ({ time: r.time, value: r.attributes[key] }));

  return (
    <div className="sensor-chart">
      <div className="chart-caption">
        <span>{title}</span>
        <span className="muted">{unit}</span>
      </div>
      {data.some((p) => p.value !== undefined) ? (
        <ResponsiveContainer width="100%" height="100%" minHeight={120}>
          <AreaChart data={data} margin={{ top: 12, right: 14, left: 0, bottom: 20 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.28} />
                <stop offset="95%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="time"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              stroke="var(--muted)"
              tick={{ fontSize: 11 }}
              minTickGap={45}
            />
            <YAxis
              domain={['auto', 'auto']}
              tick={{ fontSize: 11 }}
              width={46}
              stroke="var(--muted)"
              tickFormatter={(v) => fmt(v, 1)}
            />
            <Tooltip
              labelFormatter={(v) => new Date(v).toLocaleString()}
              formatter={(v) => [`${fmt(v, 3)} ${unit}`, title]}
              contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 6, color: 'var(--text)', fontSize: 12 }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradId})`}
              dot={data.length < 4}
              connectNulls={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="chart-empty">No {title.toLowerCase()} readings</div>
      )}
    </div>
  );
}

export default function FieldDashboard() {
  const devices = useSelector((s) => s.devices.items);
  const navigate = useNavigate();
  const location = useLocation();
  const historyPage = location.pathname === '/sensors';

  const [data, setData] = useState(null);
  const [selected, setSelected] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [group, setGroup] = useState('Environment');
  const [range, setRange] = useState(6);
  const [history, setHistory] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [showNodes, setShowNodes] = useState(true);
  const [showDetails, setShowDetails] = useState(true);
  const [settings, setSettings] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let sseReceived = false;
    const stream = new EventSource('/local-api/events');
    const handle = (e) => {
      try {
        const d = JSON.parse(e.data);
        sseReceived = true;
        setData(d);
        setError('');
      } catch {
        setError('Could not read live telemetry stream');
      }
    };
    stream.addEventListener('state', handle);

    fetch('/local-api/state')
      .then(async (r) => {
        if (!r.ok) throw Error('Telemetry service unavailable');
        const initial = await r.json();
        if (!sseReceived) setData(initial);
      })
      .catch((e) => {
        if (!sseReceived) setError(e.message);
      });

    const clock = setInterval(() => setNow(Date.now()), 1000);
    const reload = setInterval(() => setRefresh((v) => v + 1), 15000);
    return () => {
      stream.close();
      clearInterval(clock);
      clearInterval(reload);
    };
  }, []);

  const statusTick = Math.floor(now / 5000) * 5000;
  const nodes = useMemo(
    () =>
      Object.values(devices)
        .sort((a, b) => a.uniqueId.localeCompare(b.uniqueId))
        .map((d, i) => {
          const n = data?.nodes.find((item) => item.uniqueId === d.uniqueId) || {
            uniqueId: d.uniqueId,
            groups: {},
            packets: 0,
            sequenceGaps: 0,
          };
          const gps = n.groups.gps;
          const staleMs = (data?.staleSeconds || 45) * 1000;
          return {
            ...n,
            name: d.name,
            id: d.id,
            index: i,
            online: !!n.lastReceived && statusTick - n.lastReceived < staleMs,
            freshFix: !!gps?.position && statusTick - gps.received < 45000,
          };
        }),
    [devices, data, statusTick],
  );

  useEffect(() => {
    if (!selected && nodes.length) setSelected(nodes[0].uniqueId);
  }, [nodes, selected]);

  useEffect(() => {
    setHistory([]);
    setCopied(false);
  }, [selected, range]);

  const node = nodes.find((n) => n.uniqueId === selected);
  const list = nodes.filter((n) => {
    if (filter === 'online' && !n.online) return false;
    if (filter === 'fix' && !n.freshFix) return false;
    return `${n.name} ${n.uniqueId}`.toLowerCase().includes(query.toLowerCase());
  });

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setLoading(true);
    const to = Date.now();
    const from = to - range * 3600000;
    fetch(`/local-api/history?node=${encodeURIComponent(selected)}&from=${from}&to=${to}`, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error('Failed to load sensor history');
        const d = await r.json();
        setHistory(d.rows);
        setTruncated(d.truncated);
        setError('');
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selected, range, refresh]);

  const attrs = (type) => node?.groups[type]?.attributes || {};
  const env = attrs('env');
  const imu = attrs('imu');
  const health = attrs('health');
  const gps = attrs('gps');
  const stale = (type) => !node?.groups[type] || now - node.groups[type].received > 45000;

  function copyCoords() {
    if (!node?.lastFix) return;
    navigator.clipboard?.writeText(`${node.lastFix.latitude.toFixed(6)}, ${node.lastFix.longitude.toFixed(6)}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function exportData() {
    const blob = new Blob([JSON.stringify({ node: selected, exportedAt: new Date().toISOString(), rows: history }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${selected}-history.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const gw = data?.gateway;
  const gwLabel = gw?.connected
    ? gw.radio
      ? `${gw.transport === 'usb' ? 'USB' : 'Wi-Fi'} Gateway`
      : 'Radio Initializing'
    : `${gw?.connection?.mode === 'wifi' ? 'Wi-Fi' : 'USB'} Disconnected`;

  const onlineCount = nodes.filter((n) => n.online).length;
  const fixCount = nodes.filter((n) => n.freshFix).length;

  const sensorPanel = (
    <section className={`history-panel ${historyPage ? 'expanded' : ''}`}>
      <div className="section-heading">
        <div>
          <h3>
            {node?.name || 'Tracker'} <span className="muted">· {group}</span>
          </h3>
        </div>
        <div className="history-actions">
          <select aria-label="Time window" value={range} onChange={(e) => setRange(Number(e.target.value))}>
            <option value={1}>Last hour</option>
            <option value={6}>Last 6 hours</option>
            <option value={24}>Last 24 hours</option>
            <option value={168}>Last 7 days</option>
          </select>
          <button className="icon-button" title="Export JSON" onClick={exportData} disabled={!history.length}>
            <DownloadOutlined fontSize="small" />
          </button>
          {!historyPage && (
            <button className="icon-button" title="Expand" onClick={() => navigate('/sensors')}>
              <OpenInNewOutlined fontSize="small" />
            </button>
          )}
        </div>
      </div>
      <div className="chart-tabs">
        {Object.keys(definitions).map((g) => (
          <button className={g === group ? 'selected' : ''} key={g} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
        <span className="muted">{loading ? 'Loading…' : `${history.length.toLocaleString()} readings`}</span>
      </div>
      {truncated && <p className="inline-warning">Showing the first 20,000 records. Select a shorter range.</p>}
      <div className="charts-grid">
        {definitions[group].map((d) => (
          <SensorChart key={d[0]} rows={history} definition={d} />
        ))}
      </div>
    </section>
  );

  return (
    <div className="field-dashboard">
      <div className="dashboard-toolbar">
        <div className="toolbar-status">
          <span>
            <b>{onlineCount}</b> of {nodes.length} online
          </span>
          <span className="dot-sep">·</span>
          <span>
            <b>{fixCount}</b> with GPS fix
          </span>
          {!!data?.pending && (
            <>
              <span className="dot-sep">·</span>
              <span className="sync-pending">{data.pending} queued</span>
            </>
          )}
        </div>
        <div className="toolbar-actions">
          <button
            className={`gateway-button ${gw?.connected ? 'ok' : 'err'}`}
            title={gw?.connected ? `${gw.packets} packets received` : gw?.error || 'Gateway disconnected'}
            onClick={() => setSettings(true)}
          >
            <span className={`status-dot ${gw?.connected && gw?.radio ? 'online' : gw?.connected ? 'warn' : 'off'}`} />
            <SettingsInputAntennaOutlined fontSize="small" />
            <span>{gwLabel}</span>
          </button>
          <button className="toolbar-button" aria-pressed={showNodes} onClick={() => setShowNodes((v) => !v)}>
            <ListOutlined fontSize="small" />
            Trackers
          </button>
          {!historyPage && (
            <>
              <button className="toolbar-button" aria-pressed={showDetails} onClick={() => setShowDetails((v) => !v)}>
                <ViewSidebarOutlined fontSize="small" />
                Details
              </button>
              <button
                className="toolbar-button"
                onClick={() => {
                  const restore = !showNodes && !showDetails;
                  setShowNodes(restore);
                  setShowDetails(restore);
                }}
              >
                {!showNodes && !showDetails ? <FullscreenExitOutlined fontSize="small" /> : <FullscreenOutlined fontSize="small" />}
                {!showNodes && !showDetails ? 'Restore' : 'Expand Map'}
              </button>
              <button className="toolbar-button" onClick={() => navigate('/sensors')}>
                <TimelineOutlined fontSize="small" />
                Charts
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="inline-warning">
          {error}
        </div>
      )}

      <div className="dashboard-body">
        {showNodes && (
          <aside className="nodes-panel">
            <div className="nodes-heading">
              <h2>Trackers</h2>
              <span className="count-tag">{nodes.length}</span>
            </div>
            <label className="node-search">
              <SearchOutlined fontSize="small" />
              <input placeholder="Search trackers…" aria-label="Search trackers" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="node-filters">
              {[['all', 'All'], ['online', 'Online'], ['fix', 'GPS Fix']].map(([k, lbl]) => (
                <button key={k} className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>
                  {lbl}
                </button>
              ))}
            </div>
            <div className="node-list">
              {list.map((n) => {
                const bat = n.groups.health?.attributes?.batteryVoltage;
                return (
                  <button key={n.uniqueId} className={`node-card ${selected === n.uniqueId ? 'selected' : ''}`} onClick={() => setSelected(n.uniqueId)}>
                    <div className="node-card-top">
                      <span className="node-name-wrap">
                        <span className={`status-dot ${n.online ? 'online' : 'off'}`} />
                        <strong>{n.name}</strong>
                      </span>
                      <span className="node-age">{timeAgo(n.lastReceived, now)}</span>
                    </div>
                    <div className="node-identifier">
                      <span className="mono">{n.uniqueId}</span>
                      <span className="signal-wrap">
                        <SignalBars rssi={n.radio?.rssi} />
                        {typeof n.radio?.rssi === 'number' ? `${fmt(n.radio.rssi, 0)} dBm` : '—'}
                      </span>
                    </div>
                    <div className="node-card-values">
                      <span className={n.freshFix ? 'text-ok' : ''}>
                        <LocationOnOutlined />
                        {n.freshFix ? 'Live fix' : n.lastFix ? 'Last known' : 'No GPS fix'}
                      </span>
                      {typeof bat === 'number' && <span className="num">{fmt(bat, 2)} V</span>}
                    </div>
                  </button>
                );
              })}
              {!list.length && <p className="empty-copy">No trackers match your filter.</p>}
            </div>
            <button className="manage-nodes" onClick={() => navigate('/settings/devices')}>
              Manage Devices
            </button>
          </aside>
        )}

        <main className="map-column">
          {historyPage ? sensorPanel : <FieldMap nodes={nodes} selected={selected} onSelect={setSelected} route={history} />}
        </main>

        {!historyPage && showDetails && (
          <aside className="details-panel">
            <div className="details-title">
              <div>
                <h2>{node?.name || 'Select a tracker'}</h2>
                {node && (
                  <span className="details-sub">
                    <span className={`status-dot ${node.online ? 'online' : 'off'}`} />
                    {node.online ? 'Online' : 'Offline'} · {timeAgo(node.lastReceived, now)}
                  </span>
                )}
              </div>
              <button className="icon-button" title="Device settings" disabled={!node} onClick={() => navigate(`/settings/device/${node.id}`)}>
                <TuneOutlined fontSize="small" />
              </button>
            </div>

            <div className="detail-section">
              <div className="detail-heading">
                <span>Location</span>
                <span className={`pill ${node?.freshFix ? 'ok' : node?.lastFix ? 'warn' : ''}`}>
                  {node?.freshFix ? 'Live fix' : node?.lastFix ? 'Last known' : 'No fix'}
                </span>
              </div>
              <div className="coords-row">
                <span className="coordinates num">
                  {node?.lastFix ? `${fmt(node.lastFix.latitude, 6)}, ${fmt(node.lastFix.longitude, 6)}` : 'No coordinates yet'}
                </span>
                {node?.lastFix && (
                  <button className="copy-btn" onClick={copyCoords} title="Copy coordinates">
                    {copied ? <CheckOutlined fontSize="inherit" /> : <ContentCopyOutlined fontSize="inherit" />}
                  </button>
                )}
              </div>
              <div className="metric-grid">
                <Metric label="Speed" value={fmt(node?.lastFix?.speed !== undefined ? node.lastFix.speed * 1.852 : undefined)} unit="km/h" />
                <Metric label="Altitude" value={fmt(node?.lastFix?.altitude, 0)} unit="m" />
              </div>
              <div className="detail-facts num">
                <span>Satellites <b>{gps.satellites ?? '—'}</b></span>
                <span>HDOP <b>{fmt(gps.hdop)}</b></span>
                <span>Heading <b>{node?.lastFix?.heading !== undefined ? `${fmt(node.lastFix.heading, 0)}°` : '—'}</b></span>
              </div>
            </div>

            <div className={`detail-section ${stale('env') ? 'is-stale' : ''}`}>
              <div className="detail-heading">
                <span>Environment</span>
                <small>{timeAgo(node?.groups.env?.received, now)}</small>
              </div>
              <div className="metric-grid">
                <Metric label="Temp" icon={ThermostatOutlined} value={fmt(env.temperature)} unit="°C" />
                <Metric label="Humidity" icon={WaterDropOutlined} value={fmt(env.humidity)} unit="%" />
              </div>
              <Metric label="Pressure" icon={SpeedOutlined} value={fmt(env.pressure)} unit="hPa" />
            </div>

            <div className={`detail-section ${stale('imu') ? 'is-stale' : ''}`}>
              <div className="detail-heading">
                <span>Motion</span>
                <small>
                  {imu.motionEstimated === undefined ? 'Unavailable' : imu.motionEstimated ? 'Moving' : 'Still'} · {timeAgo(node?.groups.imu?.received, now)}
                </small>
              </div>
              <div className="axes num">
                <span>Axis</span><b>X</b><b>Y</b><b>Z</b>
                <span>Accel (g)</span>{['X', 'Y', 'Z'].map((k) => <b key={k}>{fmt(imu['accel' + k], 3)}</b>)}
                <span>Gyro (°/s)</span>{['X', 'Y', 'Z'].map((k) => <b key={k}>{fmt(imu['gyro' + k], 2)}</b>)}
              </div>
            </div>

            <div className="detail-section">
              <div className="detail-heading">
                <span>Power &amp; Radio</span>
                <small>{timeAgo(node?.groups.health?.received, now)}</small>
              </div>
              <div className="metric-grid">
                <Metric
                  label="Battery"
                  icon={BatteryChargingFullOutlined}
                  value={fmt(health.batteryVoltage, 2)}
                  unit="V"
                  note={health.batteryLevel !== undefined ? `${fmt(health.batteryLevel, 0)}%` : undefined}
                />
                <Metric
                  label="Last-hop signal"
                  value={fmt(node?.radio?.rssi, 0)}
                  unit="dBm"
                  note={node?.radio ? `SNR ${fmt(node.radio.snr)} dB · ${node.radio.meshRoute === 'relayed' ? `via Tracker ${node.radio.meshVia}` : node.radio.meshRoute === 'direct' ? 'Direct' : 'Route unavailable'}` : undefined}
                />
              </div>
              <div className="detail-facts num">
                <span>Packets <b>{node?.packets || 0}</b></span>
                <span>Sequence gaps <b>{node?.sequenceGaps || 0}</b></span>
                <span>Route <b>{node?.radio?.meshRoute === 'relayed' ? `Via tracker ${node.radio.meshVia}` : node?.radio?.meshRoute === 'direct' ? 'Direct' : '—'}</b></span>
                <span>Mic <b>{health.micRms ?? '—'}</b></span>
              </div>
            </div>

            <button className="details-history" onClick={() => navigate('/sensors')}>
              View Sensor Charts
            </button>
          </aside>
        )}
      </div>

      <GatewayDialog open={settings} onClose={() => setSettings(false)} gateway={data?.gateway} />
    </div>
  );
}
