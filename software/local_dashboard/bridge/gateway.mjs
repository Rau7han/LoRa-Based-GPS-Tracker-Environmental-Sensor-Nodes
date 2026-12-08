import {privateGateway} from './telemetry.mjs';
export const USB_URL='http://127.0.0.1:8765';
export function connectionOptions(config){
 const mode=config.gatewayMode||(config.gatewayUrl===USB_URL?'usb':'wifi');
 return {mode,wifiUrl:config.wifiGatewayUrl||(mode==='wifi'?config.gatewayUrl:'http://192.168.4.1'),usbUrl:USB_URL,usbAvailable:!!config.usbGatewayEnabled};
}
export function connectionUpdate(config,body){
 const current=connectionOptions(config);
 const mode=body.mode||(body.gatewayUrl===USB_URL?'usb':'wifi');
 if(!['usb','wifi'].includes(mode))throw Error('Choose USB or Wi-Fi.');
 if(mode==='usb'&&!config.usbGatewayEnabled)throw Error('The USB adapter is not installed on this laptop.');
 const address=mode==='usb'?USB_URL:privateGateway(body.wifiUrl||body.gatewayUrl||current.wifiUrl);
 if(mode==='wifi'&&['localhost','127.0.0.1'].includes(new URL(address).hostname))throw Error('For Wi-Fi, enter the gateway’s private LAN IP address.');
 return {...config,gatewayMode:mode,gatewayUrl:address,wifiGatewayUrl:mode==='wifi'?address:current.wifiUrl};
}
export async function readGateway(address,timeout=4000){
 const response=await fetch(`${privateGateway(address)}/api/state`,{redirect:'error',signal:AbortSignal.timeout(timeout)});
 if(!response.ok)throw Error(`Gateway HTTP ${response.status}`);
 const data=await response.json();
 if(typeof data.radio!=='boolean'||!Array.isArray(data.nodes)||data.nodes.length>64)throw Error('This address did not return a supported gateway snapshot.');
 return data;
}
