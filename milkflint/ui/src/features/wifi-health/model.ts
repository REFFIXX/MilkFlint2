import { snrOf } from '@/lib/snr';

export type LinkGrade = 'strong' | 'good' | 'weak' | 'poor' | 'unknown';

export interface ClientLinkAssessment {
  grade: LinkGrade;
  snr: number | undefined;
  summary: string;
  advice: string;
}

export type WifiEventKind = 'roaming' | 'steering' | 'disconnect' | 'connect' | 'password' | 'radar' | 'other';

export interface ExplainedWifiEvent {
  kind: WifiEventKind;
  mac: string | undefined;
  title: string;
  explanation: string;
  raw: string;
  source: string;
}

export interface HealthRadioInput {
  radio: string;
  band: string;
  up: boolean;
  retryFailed: boolean;
}

export interface HealthIfaceInput {
  name: string;
  ssid: string;
  disabled: boolean;
  ieee80211r: boolean;
  ieee80211k: boolean;
  bss_transition: boolean;
  /** A Multi-Link (MLO) network: Wi-Fi roaming leaves it alone, so its 802.11k/v aren't counted against steering. */
  mlo?: boolean | undefined;
}

export interface HealthFinding {
  severity: 'info' | 'warning' | 'destructive';
  title: string;
  detail: string;
}

export interface WifiHealthSummary {
  status: 'healthy' | 'attention' | 'degraded';
  headline: string;
  weakCount: number;
  roamingCount: number;
  steeringCount: number;
  disconnectCount: number;
  findings: HealthFinding[];
}

const QUIET_MS = 60_000;

export function classifyClientLink(
  signal: number | undefined,
  noise: number | undefined,
  txRateKbps: number | undefined,
  rxRateKbps: number | undefined,
  inactiveMs?: number,
): ClientLinkAssessment {
  const snr = snrOf(signal, noise);
  const txMbps = txRateKbps !== undefined ? Math.round(txRateKbps / 1000) : undefined;
  const rxMbps = rxRateKbps !== undefined ? Math.round(rxRateKbps / 1000) : undefined;
  const lowRate = txMbps !== undefined && txMbps < 72 && (rxMbps === undefined || rxMbps < 72);

  if (signal === undefined) {
    return {
      grade: 'unknown',
      snr,
      summary: 'Signal not reported yet.',
      advice: 'Wait a moment for the radio to report signal and PHY rates.',
    };
  }
  if (signal >= -58 && (snr === undefined || snr >= 28) && !lowRate) {
    return {
      grade: 'strong',
      snr,
      summary: 'Strong, clean Wi-Fi signal with high link headroom.',
      advice: 'No action needed.',
    };
  }
  if (signal >= -70 && (snr === undefined || snr >= 18) && !lowRate) {
    return {
      grade: 'good',
      snr,
      summary: 'Healthy link suitable for everyday streaming and calls.',
      advice: 'No action needed.',
    };
  }
  // A device that moved to another access point says no goodbye: this one lists
  // it for minutes, with the last weak signal it heard.
  if (inactiveMs !== undefined && inactiveMs >= QUIET_MS) {
    return {
      grade: 'unknown',
      snr,
      summary: `Nothing heard from it for ${String(Math.round(inactiveMs / 60_000))} min.`,
      advice: 'It sleeps, went away, or moved to another access point. The router removes it by itself.',
    };
  }
  if (signal >= -79 && (snr === undefined || snr >= 10)) {
    return {
      grade: 'weak',
      snr,
      summary: lowRate
        ? `Weak link (${String(signal)} dBm, ${String(txMbps)} Mbps TX) — device is holding onto a distant or congested radio.`
        : `Weak signal (${String(signal)} dBm) — throughput may drop and latency can spike.`,
      advice: 'Move closer, switch to 2.4 GHz or another mesh AP, or enable 802.11k/v roaming + usteer.',
    };
  }
  return {
    grade: 'poor',
    snr,
    summary: `Very poor signal (${String(signal)} dBm) — likely experiencing stalls or sudden disconnects.`,
    advice: 'Check placement or add a wired/mesh access point nearby.',
  };
}

const MAC_RE = /([0-9a-f]{2}(?::[0-9a-f]{2}){5})/i;

export function explainWifiEvent(raw: string, source = 'syslog'): ExplainedWifiEvent {
  const mac = MAC_RE.exec(raw)?.[1]?.toLowerCase();
  const who = mac ?? 'A device';

  if (
    /RADAR-DETECTED|CAC-FINISHED|CAC-STARTED|DFS-CAC-COMPLETED|DFS-CAC|DFS-NEW-CHANNEL|DFS-NOP-FINISHED|DFS-SCAN-START|DFS-SCAN-END/i.test(
      raw,
    )
  ) {
    const isHit = /RADAR-DETECTED/i.test(raw);
    const isScanHit = isHit && /\bscan=1\b/i.test(raw);
    if (isScanHit) {
      return {
        kind: 'radar',
        mac,
        title: 'Radar detected during passive scan',
        explanation:
          'A passive 5 GHz radar scan heard radar on this DFS channel; the radio only listened and put those channels off limits for 30 minutes.',
        raw,
        source,
      };
    }
    if (isHit) {
      return {
        kind: 'radar',
        mac,
        title: 'Radar detected on DFS channel',
        explanation: 'The 5 GHz radio heard radar and moved to a clear channel as required by regulations.',
        raw,
        source,
      };
    }
    if (/DFS-NOP-FINISHED/i.test(raw)) {
      return {
        kind: 'radar',
        mac,
        title: 'DFS channel usable again',
        explanation: 'The 30-minute non-occupancy period after radar ended, so this 5 GHz channel may be used again.',
        raw,
        source,
      };
    }
    if (/DFS-SCAN-START/i.test(raw)) {
      return {
        kind: 'radar',
        mac,
        title: 'Passive radar scan started',
        explanation: 'A passive 5 GHz radar scan started listening for radar on a DFS channel.',
        raw,
        source,
      };
    }
    if (/DFS-SCAN-END/i.test(raw)) {
      return {
        kind: 'radar',
        mac,
        title: 'Passive radar scan finished',
        explanation: 'The passive 5 GHz radar scan finished.',
        raw,
        source,
      };
    }
    return {
      kind: 'radar',
      mac,
      title: 'DFS radar check event',
      explanation: 'The 5 GHz radio checked a DFS channel for radar before transmitting.',
      raw,
      source,
    };
  }

  // usteer also logs its start, and each device that leaves
  const aboutUsteer = mac === undefined || /disconnected from node/i.test(raw);
  if (/BSS-TM|WNM.*REQ/i.test(raw) || (/steer|roam/i.test(raw) && !aboutUsteer)) {
    const rejected = /reject|refuse|status=[1-9]/i.test(raw);
    return {
      kind: 'steering',
      mac,
      title: rejected ? 'Steering suggestion declined' : 'Steering / 802.11v transition',
      explanation: rejected
        ? `${who} declined a BSS Transition request to move to a stronger AP.`
        : `${who} was nudged via 802.11v / usteer toward a stronger or less busy AP.`,
      raw,
      source,
    };
  }

  if (/AP-STA-POSSIBLE-PSK-MISMATCH/i.test(raw)) {
    return {
      kind: 'password',
      mac,
      title: 'Wrong Wi-Fi password',
      explanation: `${who} tried to join with a password that does not match. Often it still has an old one: forget the network on it, and join again.`,
      raw,
      source,
    };
  }

  if (/FT-|auth_alg=ft\b|fast transition|roamed|reassociated/i.test(raw)) {
    const failed = /fail|timeout/i.test(raw);
    return {
      kind: 'roaming',
      mac,
      title: failed ? 'Roaming attempt failed' : 'Fast Transition (802.11r) roam',
      explanation: failed
        ? `${who} tried to roam or re-authenticate but did not finish cleanly.`
        : `${who} roamed using 802.11r Fast Transition without a full reconnect.`,
      raw,
      source,
    };
  }

  if (/AP-STA-DISCONNECTED|deauthenticated|disassociated|inactivity|reason=/i.test(raw)) {
    const reason = /reason=(\d+)/i.exec(raw)?.[1];
    const reasonHint =
      reason === '4'
        ? ' (idle timeout)'
        : reason === '8'
          ? ' (device left BSS)'
          : reason === '3'
            ? ' (leaving network)'
            : reason === '1'
              ? ' (unspecified disconnect)'
              : '';
    return {
      kind: 'disconnect',
      mac,
      title: `Client disconnected${reasonHint}`,
      explanation: `${who} left or was dropped from the Wi-Fi radio${reason !== undefined ? ` (IEEE 802.11 reason ${reason})` : ''}.`,
      raw,
      source,
    };
  }

  if (/AP-STA-CONNECTED|associated/i.test(raw)) {
    return {
      kind: 'connect',
      mac,
      title: 'Client connected',
      explanation: `${who} completed association and authentication on Wi-Fi.`,
      raw,
      source,
    };
  }

  return {
    kind: 'other',
    mac,
    title: 'Wi-Fi daemon event',
    explanation: 'Logged by the router’s wireless subsystem.',
    raw,
    source,
  };
}

export function summarizeWifiHealth({
  radios,
  assessments,
  ifaces,
  usteerRunning,
  wpadFull,
  events,
}: {
  radios: readonly HealthRadioInput[];
  assessments: readonly ClientLinkAssessment[];
  ifaces: readonly HealthIfaceInput[];
  usteerRunning: boolean;
  wpadFull: boolean;
  events: readonly ExplainedWifiEvent[];
}): WifiHealthSummary {
  const weakCount = assessments.filter((a) => a.grade === 'weak' || a.grade === 'poor').length;
  const roamingCount = events.filter((e) => e.kind === 'roaming').length;
  const steeringCount = events.filter((e) => e.kind === 'steering').length;
  const disconnectCount = events.filter((e) => e.kind === 'disconnect').length;

  const findings: HealthFinding[] = [];
  const failedRadios = radios.filter((r) => r.retryFailed);
  if (failedRadios.length > 0) {
    findings.push({
      severity: 'destructive',
      title: 'A radio failed to start',
      detail: `${failedRadios.map((r) => r.band.toUpperCase()).join(', ')} could not start hostapd. Check country code and channel settings.`,
    });
  }

  if (!wpadFull) {
    findings.push({
      severity: 'warning',
      title: 'Full wpad not detected',
      detail: '802.11k/r/v roaming features require wpad-mbedtls.',
    });
  }

  const activeIfaces = ifaces.filter((i) => !i.disabled && i.mlo !== true);
  if (usteerRunning && activeIfaces.some((i) => !i.ieee80211k || !i.bss_transition)) {
    findings.push({
      severity: 'warning',
      title: 'Steering needs 802.11k and 802.11v',
      detail: 'usteer is running, but at least one active SSID has 802.11k or 802.11v off.',
    });
  }

  if (weakCount > 0) {
    findings.push({
      severity: 'warning',
      title: `${String(weakCount)} weak ${weakCount === 1 ? 'client' : 'clients'} connected`,
      detail: 'Weak clients use more airtime at low rates and can slow down other devices on the same band.',
    });
  }

  if (disconnectCount >= 6) {
    findings.push({
      severity: 'info',
      title: `${String(disconnectCount)} recent disconnects logged`,
      detail: 'Frequent disconnects can happen when a device sits on the edge of coverage or bounces between bands.',
    });
  }

  const hasDestructive = findings.some((f) => f.severity === 'destructive');
  const hasWarning = findings.some((f) => f.severity === 'warning');
  const status = hasDestructive ? 'degraded' : hasWarning ? 'attention' : 'healthy';

  const headline =
    status === 'degraded'
      ? 'A Wi-Fi radio needs attention'
      : status === 'attention'
        ? weakCount > 0
          ? `${String(weakCount)} ${weakCount === 1 ? 'client has' : 'clients have'} weak Wi-Fi signal`
          : 'Roaming or radio configuration needs attention'
        : radios.some((r) => r.up)
          ? 'Radios and connected links look healthy'
          : 'No active Wi-Fi radios right now';

  return { status, headline, weakCount, roamingCount, steeringCount, disconnectCount, findings };
}
