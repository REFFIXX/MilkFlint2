import { getInterfaces, type NetworkInterface } from '@/lib/api/network';
import { getConfig } from '@/lib/api/uci';
import { getIwinfo, getWirelessStatus, type IwinfoInfo } from '@/lib/api/wireless';
import { type Mwan3ServiceState, readMwan3Config, readMwan3Service } from '../mwan3/api';
import { savedUplink, type Uplink, type UplinkConfigs } from './model';

export interface UplinkRadio {
  name: string;
  band: string;
  enabled: boolean;
}

export interface UplinkData {
  configs: UplinkConfigs;
  saved: Uplink | undefined;
  radios: UplinkRadio[];
  interfaces: NetworkInterface[];
  /** the live link, while it is joined */
  link: IwinfoInfo | undefined;
  service: Mwan3ServiceState;
}

export async function loadUplinkConfigs(): Promise<UplinkConfigs> {
  const [wireless, network, firewall, mwan3, milkflint] = await Promise.all([
    getConfig('wireless').catch(() => []),
    getConfig('network'),
    getConfig('firewall'),
    readMwan3Config(),
    getConfig('milkflint').catch(() => []),
  ]);
  return { wireless, network, firewall, mwan3, milkflint };
}

export async function loadUplink(): Promise<UplinkData> {
  const [configs, interfaces, service, status] = await Promise.all([
    loadUplinkConfigs(),
    getInterfaces(),
    readMwan3Service(),
    getWirelessStatus().catch((): Awaited<ReturnType<typeof getWirelessStatus>> => ({})),
  ]);
  const saved = savedUplink(configs);
  const radios = configs.wireless
    .filter((s) => s['.type'] === 'wifi-device')
    .map((s) => ({
      name: s['.name'],
      band: status[s['.name']]?.config?.band ?? (typeof s['band'] === 'string' ? s['band'] : ''),
      enabled: s['disabled'] !== '1',
    }));
  const ifname =
    saved === undefined ? undefined : status[saved.radio]?.interfaces?.find((i) => i.section === saved.section)?.ifname;
  const link = ifname === undefined ? undefined : await getIwinfo(ifname).catch(() => undefined);
  return { configs, saved, radios, interfaces, link, service };
}
