// The Flint 2 ports on the Internet page: role, the speed the board is
// built for, the link that is up now, and which port is the internet port.
import { InfoIcon } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { CardHeading } from '@/components/card-heading';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useLoad } from '@/hooks/use-load';
import { getBuiltinPorts, type NetworkDevice, type NetworkInterface } from '@/lib/api/network';
import { cn, errorMessage } from '@/lib/utils';
import { BOARD_RATED, boardPort, chipText, FLINT2_PORTS, portList, portsOf, speedText } from '../dashboard/ports';

export function InternetPorts({
  devices,
  interfaces,
  busy,
  sqmOn,
  onUsePort,
}: {
  devices: Readonly<Record<string, NetworkDevice>> | undefined;
  interfaces: readonly NetworkInterface[] | undefined;
  busy: boolean;
  sqmOn: boolean;
  onUsePort: (device: string) => Promise<boolean>;
}): ReactElement {
  const builtin = useLoad(() => getBuiltinPorts().catch(() => [...FLINT2_PORTS]));
  const board = builtin.data !== undefined && builtin.data.length > 0 ? builtin.data : FLINT2_PORTS;
  const wan = interfaces?.find((i) => i.interface === 'wan');
  const ports = portsOf(portList(board, devices ?? {}, wan), devices ?? {}, interfaces ?? [], () => undefined).sort(
    (a, b) => (boardPort(a.device)?.casePort ?? 100) - (boardPort(b.device)?.casePort ?? 100),
  );
  const [chosen, setChosen] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const label = ports.find((port) => port.device === chosen)?.label ?? 'This port';

  return (
    <Card>
      <CardHeading
        title="Ports"
        description="Ports 01–06 match the GL-MT6000 sockets. Any port can be assigned as WAN (default: Port 01, eth1)."
      />
      <CardContent className="flex flex-col gap-4">
        <Note tone="info" icon={<InfoIcon />} title="Port layout">
          Port 01 (eth1) has a dedicated 2.5G PHY. Ports 02–06 (lan1–lan5) share the MT7531 switch over the gmac0 2.5G CPU link;
          lan1 is 2.5G and lan2–lan5 are 1G.
        </Note>
        {devices === undefined ? (
          <p className="text-sm text-muted-foreground">Reading the ports…</p>
        ) : (
          <ul className="flex flex-col divide-y border-y">
            <li className="hidden py-2 text-xs text-muted-foreground sm:grid sm:grid-cols-[3rem_minmax(0,1.4fr)_6rem_9rem_minmax(0,1fr)_auto] sm:gap-3">
              <span>Port</span>
              <span>Name</span>
              <span>Role</span>
              <span>Rated</span>
              <span>Link</span>
              <span />
            </li>
            {ports.map((p) => {
              const face = boardPort(p.device);
              const wedged = p.device === 'eth1' && p.link && p.mbit === undefined;
              const known = BOARD_RATED[p.device] !== undefined;
              return (
                <li
                  key={p.device}
                  className="grid gap-2 py-3 sm:grid-cols-[3rem_minmax(0,1.4fr)_6rem_9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-3"
                >
                  <span className="font-medium tabular">{face === undefined ? '–' : String(face.casePort).padStart(2, '0')}</span>
                  <span>
                    <span className="block font-medium">{p.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {p.device}
                      {face === undefined ? '' : ` · ${chipText(face.chip)}`}
                    </span>
                  </span>
                  <span className="text-sm text-muted-foreground">{p.wan ? 'Internet' : 'LAN'}</span>
                  <span className="text-sm tabular">
                    {p.maxMbit === undefined ? 'Speed not rated' : `Up to ${speedText(p.maxMbit)}`}
                  </span>
                  <span className={cn('text-sm tabular', wedged && 'text-foreground')}>
                    {!p.link
                      ? 'No link'
                      : p.mbit === undefined
                        ? 'Link, no speed'
                        : `${speedText(p.mbit)}${p.half ? ', half duplex' : ''}`}
                    {wedged ? ' · 2.5G PHY may need a power cycle if wedged.' : ''}
                  </span>
                  {p.wan || !known ? (
                    <span />
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy || saving}
                      onClick={() => {
                        setError(undefined);
                        setChosen(p.device);
                      }}
                    >
                      Use as internet
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
      <Dialog
        open={chosen !== undefined}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setChosen(undefined);
            setError(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{label} becomes the internet port</DialogTitle>
            <DialogDescription>
              Device {chosen ?? label} becomes WAN and the current WAN port joins LAN. Provider VLANs
              {sqmOn ? ' and Smart Queue' : ''} move with it. Reconnect your cable first if you are managing the router through{' '}
              {label}. A hard wedge of the 2.5G WAN PHY may still need a power cycle.
            </DialogDescription>
          </DialogHeader>
          {error !== undefined && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => {
                setChosen(undefined);
                setError(undefined);
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={saving || chosen === undefined}
              onClick={() => {
                if (chosen === undefined) return;
                setSaving(true);
                setError(undefined);
                void onUsePort(chosen)
                  .then((ok) => {
                    if (ok) setChosen(undefined);
                    else setError('The port was not changed. Check the status message above.');
                  })
                  .catch((err: unknown) => {
                    setError(errorMessage(err));
                  })
                  .finally(() => {
                    setSaving(false);
                  });
              }}
            >
              {saving ? 'Moving…' : 'Use this port'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
