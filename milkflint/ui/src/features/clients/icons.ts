// The icon that a person picks for a device: a device_icon section of
// milkflint's config. Without one, a device has the icon of its connection.
import {
  AirVentIcon,
  CarIcon,
  CastIcon,
  CctvIcon,
  CoffeeIcon,
  CpuIcon,
  Gamepad2Icon,
  HardDriveIcon,
  HeadphonesIcon,
  HeaterIcon,
  JoystickIcon,
  LaptopIcon,
  LightbulbIcon,
  LockIcon,
  MicrowaveIcon,
  MonitorIcon,
  PlugIcon,
  PrinterIcon,
  ProjectorIcon,
  RefrigeratorIcon,
  RobotVacuumIcon,
  RouterIcon,
  ServerIcon,
  SmartphoneIcon,
  SolarPanelIcon,
  SpeakerIcon,
  TabletIcon,
  ThermometerIcon,
  TvIcon,
  WashingMachineIcon,
  WatchIcon,
} from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';
import { type Change, type Section, str } from '@/lib/api/uci';
import { macKey } from './first-seen';
import { PlayStationLogo, RazerLogo, RogLogo, XboxLogo } from './logos';

/** By what is saved. The order is the order of the list. */
export const DEVICE_ICONS: Readonly<Record<string, { label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }>> = {
  phone: { label: 'Phone', icon: SmartphoneIcon },
  tablet: { label: 'Tablet', icon: TabletIcon },
  laptop: { label: 'Laptop', icon: LaptopIcon },
  computer: { label: 'Computer', icon: MonitorIcon },
  gaming: { label: 'Gaming PC', icon: JoystickIcon },
  tv: { label: 'TV', icon: TvIcon },
  streamer: { label: 'TV box or stick', icon: CastIcon },
  console: { label: 'Game console', icon: Gamepad2Icon },
  playstation: { label: 'PlayStation', icon: PlayStationLogo },
  xbox: { label: 'Xbox', icon: XboxLogo },
  rog: { label: 'ASUS ROG', icon: RogLogo },
  razer: { label: 'Razer', icon: RazerLogo },
  speaker: { label: 'Speaker', icon: SpeakerIcon },
  headphones: { label: 'Headphones', icon: HeadphonesIcon },
  watch: { label: 'Watch', icon: WatchIcon },
  projector: { label: 'Projector', icon: ProjectorIcon },
  printer: { label: 'Printer', icon: PrinterIcon },
  nas: { label: 'Network storage', icon: HardDriveIcon },
  server: { label: 'Server', icon: ServerIcon },
  router: { label: 'Router or access point', icon: RouterIcon },
  camera: { label: 'Camera', icon: CctvIcon },
  light: { label: 'Light', icon: LightbulbIcon },
  plug: { label: 'Smart plug', icon: PlugIcon },
  thermostat: { label: 'Thermostat', icon: ThermometerIcon },
  heater: { label: 'Heating', icon: HeaterIcon },
  aircon: { label: 'Air conditioner', icon: AirVentIcon },
  lock: { label: 'Door lock', icon: LockIcon },
  solar: { label: 'Solar panels', icon: SolarPanelIcon },
  vacuum: { label: 'Robot vacuum', icon: RobotVacuumIcon },
  washer: { label: 'Washing machine', icon: WashingMachineIcon },
  fridge: { label: 'Fridge', icon: RefrigeratorIcon },
  oven: { label: 'Oven or microwave', icon: MicrowaveIcon },
  coffee: { label: 'Coffee machine', icon: CoffeeIcon },
  car: { label: 'Car', icon: CarIcon },
  board: { label: 'Small computer', icon: CpuIcon },
};

/** The picked icons, by MAC address. */
export function iconsOf(milkflint: readonly Section[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const s of milkflint) {
    const mac = s['.type'] === 'device_icon' ? str(s, 'mac') : undefined;
    const icon = str(s, 'icon');
    if (mac !== undefined && icon !== undefined) out.set(macKey(mac), icon);
  }
  return out;
}

/** From the icon it has now to `icon`; empty: the icon of its connection. */
export function iconChanges(mac: string, now: string | undefined, icon: string): Change[] {
  if ((now ?? '') === icon) return [];
  const name = `icon_${mac.toLowerCase().replaceAll(':', '')}`;
  if (icon === '') return [{ op: 'delete', config: 'milkflint', section: name }];
  const values = { mac: mac.toLowerCase(), icon };
  return [
    now === undefined
      ? { op: 'add', config: 'milkflint', type: 'device_icon', name, values }
      : { op: 'set', config: 'milkflint', section: name, values },
  ];
}
