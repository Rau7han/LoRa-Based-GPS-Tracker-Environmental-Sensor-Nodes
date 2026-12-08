export const groups = ['env', 'imu', 'gps', 'health'];
const number = (v) => typeof v === 'number' && Number.isFinite(v);
export function normalize(payload, meta = {}) {
  if (!payload || !Number.isInteger(payload.id) || !groups.includes(payload.type)
    || !Number.isInteger(payload.q) || payload.q < 0 || !number(payload.up) || payload.up < 0) return null;
  const a = { sequence: payload.q, nodeUptime: payload.up, packetType: payload.type, gpsValid: false };
  const put = (name, value) => { if (number(value)) a[name] = value; };
  put('rssi', meta.rssi); put('snr', meta.snr);
  const mesh=payload._mesh;
  if(mesh && Number.isInteger(mesh.boot)&&mesh.boot>0&&mesh.boot<=0xffffffff&&[0,1].includes(mesh.hop)) {
    a.meshBoot=mesh.boot; a.meshHop=mesh.hop; a.meshVia=mesh.hop?mesh.via:0;
    a.meshRoute=mesh.hop?'relayed':'direct';
    put('meshMessage',mesh.message);put('rssi',mesh.rssi);put('snr',mesh.snr);
  }
  if (payload.type === 'env') {
    a.environmentOk = payload.ok === true;
    if (a.environmentOk) { put('temperature', payload.c); put('humidity', payload.rh); put('pressure', payload.hpa); }
  }
  if (payload.type === 'imu') {
    a.imuOk = payload.ok === true;
    if (a.imuOk) {
      for (const [key, prefix] of [['acc', 'accel'], ['gyro', 'gyro']]) {
        if (Array.isArray(payload[key]) && payload[key].length === 3) payload[key].forEach((v, i) => put(prefix + 'XYZ'[i], v));
      }
      if (['accelX','accelY','accelZ','gyroX','gyroY','gyroZ'].every(k => number(a[k]))) {
        a.motionEstimated = Math.abs(Math.hypot(a.accelX,a.accelY,a.accelZ)-1) > 0.12 || Math.hypot(a.gyroX,a.gyroY,a.gyroZ) > 10;
      }
    }
  }
  if (payload.type === 'health') {
    put('batteryVoltage', payload.bat); put('batteryLevel', payload.battery);
    put('micRms', payload.rms); put('micPeak', payload.peak); put('micSamples', payload.samples);
    a.microphoneOk=payload.mic===true; a.driverOk=payload.drv===true; a.motorOn=payload.motor===true; a.flashOk=payload.flash===true;
  }
  const fix = payload.type === 'gps' && payload.fix === true && number(payload.lat) && number(payload.lon)
    && Math.abs(payload.lat)<=90 && Math.abs(payload.lon)<=180;
  let position = null;
  if (payload.type === 'gps') {
    put('satellites',payload.sat); put('hdop',payload.hdop); put('nmeaCount',payload.nmea);
    a.gpsValid=fix;
    if (fix) {
      position={latitude:payload.lat,longitude:payload.lon};
      if(number(payload.alt))position.altitude=payload.alt;
      if(number(payload.kmh)&&payload.kmh>=0)position.speed=payload.kmh / 1.852;
      if(number(payload.heading)&&payload.heading>=0&&payload.heading<360)position.heading=payload.heading;
    }
  }
  return { type:payload.type, sequence:payload.q, uptime:payload.up, attributes:a, position };
}
export function osmandParams(uniqueId, record, timestamp) {
  const p = new URLSearchParams({id:uniqueId,timestamp:new Date(timestamp).toISOString(),valid:String(!!record.position)});
  for(const [k,v] of Object.entries(record.attributes)) p.set(k,String(v));
  if(record.position) {
    p.set('lat',record.position.latitude);p.set('lon',record.position.longitude);
    for(const k of ['altitude','speed','heading'])if(record.position[k]!==undefined)p.set(k,record.position[k]);
  }
  return p;
}
export function privateGateway(input) {
  const u=new URL(input);
  if(u.protocol!=='http:'||u.username||u.password||u.search||u.hash)throw Error('Use an http:// private-network gateway address.');
  const h=u.hostname;
  if(!(h==='localhost'||h==='127.0.0.1'||/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)||/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)||/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(h)))throw Error('Gateway must be on the local private network.');
  return u.origin;
}
