import { useEffect, useState } from 'react';

export const SITE_LAUNCH_ISO = '2026-11-14T08:30:00+07:00';
export const SITE_LAUNCH_DATE_LABEL = '14/11/2026 • 08:30 (K1183)';
export const SITE_LAUNCH_MS = Date.parse(SITE_LAUNCH_ISO);

export interface SiteUptimeSnapshot {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalHours: number;
  formattedFull: string;
  formattedCompact: string;
}

export function computeSiteUptime(nowMs: number = Date.now()): SiteUptimeSnapshot {
  const diffMs = Math.max(0, nowMs - SITE_LAUNCH_MS);
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const totalHours = Math.floor(totalSeconds / 3600);

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  return {
    days,
    hours,
    minutes,
    seconds,
    totalHours,
    formattedFull: `${days} ngày ${hh} giờ ${mm} phút ${ss} giây`,
    formattedCompact: `${days} ngày • ${hh}:${mm}:${ss}`,
  };
}

export function useSiteUptime(): SiteUptimeSnapshot {
  const [uptime, setUptime] = useState<SiteUptimeSnapshot>(() => computeSiteUptime());

  useEffect(() => {
    const id = window.setInterval(() => {
      setUptime(computeSiteUptime());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return uptime;
}
