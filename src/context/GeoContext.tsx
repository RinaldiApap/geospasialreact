import React, { createContext, useContext, useState, type ReactNode } from 'react';

export type AreaUnit = 'km2' | 'ha' | 'm2';
export type ThemeMode = 'dark' | 'light';

export interface GeoPalette {
  mode: ThemeMode;
  bgPage: string;
  bgSurface: string;
  bgCard: string;
  bgElevated: string;
  border: string;
  borderAccent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentBright: string;
  accentTextOn: string;
  popAccent: string;
  chipIdleBg: string;
}

const DARK_PALETTE: GeoPalette = {
  mode: 'dark',
  bgPage: '#070D17',
  bgSurface: '#0B1320',
  bgCard: '#0F1826',
  bgElevated: '#162235',
  border: 'rgba(148, 163, 184, 0.16)',
  borderAccent: 'rgba(45, 212, 191, 0.3)',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#64748B',
  accent: '#14B8A6',
  accentBright: '#2DD4BF',
  accentTextOn: '#042F2E',
  popAccent: '#FBBF24',
  chipIdleBg: 'rgba(15, 24, 38, 0.9)',
};

const LIGHT_PALETTE: GeoPalette = {
  mode: 'light',
  bgPage: '#F1F5F9',
  bgSurface: '#FFFFFF',
  bgCard: '#FFFFFF',
  bgElevated: '#F8FAFC',
  border: 'rgba(148, 163, 184, 0.32)',
  borderAccent: 'rgba(13, 148, 136, 0.35)',
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  accent: '#0D9488',
  accentBright: '#0F766E',
  accentTextOn: '#FFFFFF',
  popAccent: '#D97706',
  chipIdleBg: 'rgba(255, 255, 255, 0.94)',
};

interface GeoContextValue {
  unit: AreaUnit;
  setUnit: (u: AreaUnit) => void;
  is3D: boolean;
  setIs3D: (v: boolean) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
  toggleSidebar: () => void;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  toggleThemeMode: () => void;
  palette: GeoPalette;
}

const GeoContext = createContext<GeoContextValue | null>(null);

export function GeoProvider({ children }: { children: ReactNode }) {
  const [unit, setUnit] = useState<AreaUnit>('km2');
  const [is3D, setIs3D] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');

  const toggleSidebar = () => setSidebarOpen((prev) => !prev);
  const toggleThemeMode = () => setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const palette = themeMode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;

  return (
    <GeoContext.Provider
      value={{
        unit,
        setUnit,
        is3D,
        setIs3D,
        sidebarOpen,
        setSidebarOpen,
        toggleSidebar,
        themeMode,
        setThemeMode,
        toggleThemeMode,
        palette,
      }}>
      {children}
    </GeoContext.Provider>
  );
}

export function useGeo() {
  const ctx = useContext(GeoContext);
  if (!ctx) {
    throw new Error('useGeo must be used within GeoProvider');
  }
  return ctx;
}

export function formatAreaValue(areaKm2: number | undefined | null, unit: AreaUnit): string {
  if (areaKm2 === undefined || areaKm2 === null || Number.isNaN(areaKm2)) return '—';
  if (unit === 'km2') {
    return `${areaKm2.toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} km²`;
  }
  if (unit === 'ha') {
    return `${(areaKm2 * 100).toLocaleString('id-ID', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} ha`;
  }
  return `${Math.round(areaKm2 * 1_000_000).toLocaleString('id-ID')} m²`;
}
