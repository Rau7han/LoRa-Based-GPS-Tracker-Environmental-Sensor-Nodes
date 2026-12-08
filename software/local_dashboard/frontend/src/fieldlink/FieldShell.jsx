import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Tooltip, IconButton, useTheme } from '@mui/material';
import {
  MapOutlined,
  TimelineOutlined,
  RouteOutlined,
  FenceOutlined,
  AssessmentOutlined,
  SettingsOutlined,
  LightModeOutlined,
  DarkModeOutlined,
  LogoutOutlined,
  MyLocationOutlined,
} from '@mui/icons-material';
import { sessionActions } from '../store';
import './fieldlink.css';

const links = [
  ['/', 'Live Map', MapOutlined],
  ['/sensors', 'Sensor History', TimelineOutlined],
  ['/replay', 'Route Replay', RouteOutlined],
  ['/geofences', 'Geofences', FenceOutlined],
  ['/reports/summary', 'Reports', AssessmentOutlined],
  ['/settings/devices', 'Devices & Settings', SettingsOutlined],
];

export default function FieldShell({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const theme = useTheme();
  const user = useSelector((s) => s.session.user);
  const socket = useSelector((s) => s.session.socket);
  const [error, setError] = useState('');

  async function toggleTheme() {
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...user,
          attributes: { ...user.attributes, darkMode: theme.palette.mode !== 'dark' },
        }),
      });
      if (!res.ok) throw Error('Could not save theme preference');
      dispatch(sessionActions.updateUser(await res.json()));
    } catch (e) {
      setError(e.message);
    }
  }

  async function logout() {
    await fetch('/api/session', { method: 'DELETE' });
    dispatch(sessionActions.updateUser(null));
    navigate('/login');
  }

  const isActive = (url) => (url === '/' ? location.pathname === '/' : location.pathname.startsWith(url.split('/').slice(0, 2).join('/')));
  const title = links.find(([url]) => isActive(url))?.[1] || 'Dashboard';

  return (
    <div className={`field-shell ${theme.palette.mode}`}>
      <aside className="field-rail">
        <button className="field-mark" onClick={() => navigate('/')} aria-label="LoRa Tracker Home">
          <MyLocationOutlined />
        </button>
        <nav>
          {links.map(([url, label, Icon]) => (
            <Tooltip key={url} title={label} placement="right">
              <button className={isActive(url) ? 'active' : ''} onClick={() => navigate(url)} aria-label={label}>
                <Icon />
              </button>
            </Tooltip>
          ))}
        </nav>
        <div className="rail-bottom">
          <Tooltip title={theme.palette.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} placement="right">
            <IconButton onClick={toggleTheme} aria-label="Toggle theme">
              {theme.palette.mode === 'dark' ? <LightModeOutlined /> : <DarkModeOutlined />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Sign out" placement="right">
            <IconButton onClick={logout} aria-label="Sign out">
              <LogoutOutlined />
            </IconButton>
          </Tooltip>
          <span className="avatar" title={user?.name || ''}>
            {user?.name?.slice(0, 2).toUpperCase() || 'U'}
          </span>
        </div>
      </aside>
      <div className="field-workspace">
        <header className="field-header">
          <div className="header-left">
            <strong className="brand-name">LoRa Tracker</strong>
            <span className="header-divider" />
            <span className="workspace-title">{title}</span>
          </div>
          <div className="header-right">
            <span className="connection-pill">
              <span className={socket ? 'status-dot online' : 'status-dot'} />
              {socket ? 'Connected' : 'Connecting…'}
            </span>
            <span className="user-name">{user?.name}</span>
          </div>
        </header>
        {error && <div className="inline-warning" role="alert">{error}</div>}
        <div className="field-page">{children}</div>
      </div>
    </div>
  );
}
