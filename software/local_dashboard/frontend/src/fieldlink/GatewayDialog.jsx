import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { UsbOutlined, WifiOutlined } from '@mui/icons-material';

export default function GatewayDialog({ open, onClose, gateway }) {
  const [mode, setMode] = useState('usb');
  const [wifiUrl, setWifiUrl] = useState('http://192.168.4.1');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(gateway?.connection?.mode || (gateway?.transport === 'usb' ? 'usb' : 'wifi'));
    setWifiUrl(gateway?.connection?.wifiUrl || 'http://192.168.4.1');
    setResult(null);
    setError('');
  }, [open]);

  function choose(next) {
    if (next) {
      setMode(next);
      setResult(null);
      setError('');
    }
  }

  function edit(value) {
    setWifiUrl(value);
    setResult(null);
    setError('');
  }

  async function request(action) {
    setBusy(action);
    setError('');
    setResult(null);
    try {
      const response = await fetch(action === 'test' ? '/local-api/gateway/test' : '/local-api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, wifiUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Request failed');
      if (action === 'test') setResult(data);
      else onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <Dialog open={open} onClose={() => { if (!busy) onClose(); }} maxWidth="xs" fullWidth>
      <DialogTitle>Gateway Transport</DialogTitle>
      <DialogContent>
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={mode}
          onChange={(_, v) => choose(v)}
          disabled={!!busy}
          aria-label="Gateway transport"
          sx={{ mb: 2, mt: 0.5 }}
        >
          <ToggleButton value="usb" disabled={gateway?.connection?.usbAvailable === false}>
            <UsbOutlined fontSize="small" sx={{ mr: 1 }} />
            USB Serial
          </ToggleButton>
          <ToggleButton value="wifi">
            <WifiOutlined fontSize="small" sx={{ mr: 1 }} />
            Wi-Fi HTTP
          </ToggleButton>
        </ToggleButtonGroup>

        {mode === 'usb' ? (
          <Typography variant="body2" color="text.secondary">
            Reads gateway snapshots over local USB serial adapter (127.0.0.1:8765).
          </Typography>
        ) : (
          <Box>
            <TextField
              autoComplete="off"
              fullWidth
              size="small"
              label="Gateway Endpoint URL"
              placeholder="http://192.168.4.1"
              value={wifiUrl}
              onChange={(e) => edit(e.target.value)}
              disabled={!!busy}
              margin="dense"
              helperText="AP default: http://192.168.4.1 (SSID: LoRa-Tracker-Test) or LAN IP."
            />
            <Button size="small" disabled={!!busy} onClick={() => edit('http://192.168.4.1')} sx={{ mt: 0.5 }}>
              Set AP Default
            </Button>
          </Box>
        )}

        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        {result && (
          <Alert severity={result.reachable && result.radio ? 'success' : 'warning'} sx={{ mt: 2 }}>
            {result.reachable
              ? result.radio
                ? `OK · ${result.onlineNodes} online · ${result.packets} packets`
                : 'Gateway reachable, LoRa radio initializing'
              : result.error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button disabled={!!busy} onClick={onClose}>Cancel</Button>
        <Button disabled={!!busy} onClick={() => request('test')}>
          {busy === 'test' ? 'Testing…' : 'Test'}
        </Button>
        <Button variant="contained" disabled={!!busy} onClick={() => request('save')}>
          {busy === 'save' ? 'Applying…' : 'Apply'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
