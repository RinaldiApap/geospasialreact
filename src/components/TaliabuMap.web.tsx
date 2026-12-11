import { Ionicons } from '@expo/vector-icons';
import {
  Map as MapLibreMap,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
  type LngLatBoundsLike,
  type MapMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { formatAreaValue, useGeo, type AreaUnit } from '@/context/GeoContext';
import { TALIABU_STATS } from '@/data/taliabuStats';

type BasemapMode = 'darkgrid' | 'darkstreets' | 'satellite';
type AdminLevel = 'kabupaten' | 'kecamatan' | 'desa';
type SidebarTab = 'eksplorasi' | 'layers';

interface LayerFilters {
  pemerintahan: boolean;
  kesehatan: boolean;
  tempatPenting: boolean;
  dataran: boolean;
  gunungBukit: boolean;
  kontur: boolean;
  jalanSungai: boolean;
  permukiman: boolean;
}

interface SearchItem {
  id: string;
  title: string;
  subtitle: string;
  kind: 'kabupaten' | 'kecamatan' | 'desa' | 'poi';
  center: [number, number];
  bbox?: [number, number, number, number];
  properties: Record<string, any>;
}

const TALIABU_BOUNDS: LngLatBoundsLike = [
  [124.24, -2.12],
  [125.41, -1.55],
];

const INITIAL_CENTER: [number, number] = [124.81, -1.83];

// Tactical dark teal/cyan polygon palette per Kecamatan matching GeospasialRust
const KEC_DARK_PALETTE: Record<string, string> = {
  'taliabu-barat': '#0F4C5C',
  'taliabu-utara': '#115E59',
  'taliabu-timur': '#0E4A5C',
  'taliabu-timur-selatan': '#134E4A',
  'taliabu-selatan': '#114B4F',
  'taliabu-barat-laut': '#164E63',
  tabona: '#0D5C63',
  lede: '#135361',
};

const KEC_LIGHT_PALETTE: Record<string, string> = {
  'taliabu-barat': '#0EA5E9',
  'taliabu-utara': '#10B981',
  'taliabu-timur': '#14B8A6',
  'taliabu-timur-selatan': '#EF4444',
  'taliabu-selatan': '#F59E0B',
  'taliabu-barat-laut': '#EC4899',
  tabona: '#6366F1',
  lede: '#8B5CF6',
};

function buildKecFillExpr(mode: 'dark' | 'light'): any {
  const pal = mode === 'dark' ? KEC_DARK_PALETTE : KEC_LIGHT_PALETTE;
  return [
    'match',
    ['get', 'id'],
    'taliabu-barat',
    pal['taliabu-barat'],
    'taliabu-utara',
    pal['taliabu-utara'],
    'taliabu-timur',
    pal['taliabu-timur'],
    'taliabu-timur-selatan',
    pal['taliabu-timur-selatan'],
    'taliabu-selatan',
    pal['taliabu-selatan'],
    'taliabu-barat-laut',
    pal['taliabu-barat-laut'],
    'tabona',
    pal.tabona,
    'lede',
    pal.lede,
    mode === 'dark' ? '#0F3D4C' : '#0EA5E9',
  ];
}

function fmtInt(n: number | undefined | null): string {
  if (n === undefined || n === null || Number.isNaN(n)) return '—';
  return Math.round(n).toLocaleString('id-ID');
}

function fmtDec(n: number | undefined | null, digits = 2): string {
  if (n === undefined || n === null || Number.isNaN(n)) return '—';
  return Number(n).toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function makePinIcon(bg: string, symbol: string): ImageData {
  const size = 56;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft outer glow
  ctx.beginPath();
  ctx.arc(28, 24, 21, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fill();

  // Pin tail
  ctx.beginPath();
  ctx.moveTo(19, 33);
  ctx.lineTo(28, 52);
  ctx.lineTo(37, 33);
  ctx.closePath();
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();

  // White ring
  ctx.beginPath();
  ctx.arc(28, 24, 17.5, 0, Math.PI * 2);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();

  // Inner colored circle
  ctx.beginPath();
  ctx.arc(28, 24, 14.5, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();

  // Symbol glyph
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(symbol, 28, 25);

  return ctx.getImageData(0, 0, size, size);
}

function buildInitialStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'GeoTaliabu Dark RBI-50K',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      'osm-streets': {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
      'esri-sat': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution: '© Esri World Imagery',
      },
      'taliabu-dem': {
        type: 'raster-dem',
        tiles: ['/data/dem/{z}/{x}/{y}.png'],
        tileSize: 256,
        encoding: 'terrarium',
        minzoom: 8,
        maxzoom: 11,
        bounds: [124.25, -2.1, 125.4, -1.55],
      },
      'admin-kabupaten': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.5,
        buffer: 64,
      },
      'admin-kecamatan': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.5,
        buffer: 64,
      },
      'admin-desa': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.5,
        buffer: 64,
      },
      'elevation-zones': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.6,
        buffer: 64,
      },
      permukiman: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.4,
      },
      danau: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.4,
      },
      sungai: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.6,
        buffer: 64,
      },
      jalan: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.6,
        buffer: 64,
      },
      kontur: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        tolerance: 0.8,
        buffer: 64,
      },
      'poi-taliabu': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
    },
    layers: [
      {
        id: 'background-ocean',
        type: 'background',
        paint: {
          'background-color': '#131820',
        },
      },
      {
        id: 'base-osm-streets',
        type: 'raster',
        source: 'osm-streets',
        layout: { visibility: 'none' },
        paint: {
          'raster-opacity': 0.88,
        },
      },
      {
        id: 'base-satellite',
        type: 'raster',
        source: 'esri-sat',
        layout: { visibility: 'visible' },
        paint: {
          'raster-opacity': 0.92,
        },
      },
      {
        id: 'kabupaten-land-base',
        type: 'fill',
        source: 'admin-kabupaten',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': '#0C2634',
          'fill-opacity': 0.92,
        },
      },
      {
        id: 'admin-kecamatan-fill',
        type: 'fill',
        source: 'admin-kecamatan',
        paint: {
          'fill-color': [
            'match',
            ['get', 'id'],
            'taliabu-barat',
            KEC_DARK_PALETTE['taliabu-barat'],
            'taliabu-utara',
            KEC_DARK_PALETTE['taliabu-utara'],
            'taliabu-timur',
            KEC_DARK_PALETTE['taliabu-timur'],
            'taliabu-timur-selatan',
            KEC_DARK_PALETTE['taliabu-timur-selatan'],
            'taliabu-selatan',
            KEC_DARK_PALETTE['taliabu-selatan'],
            'taliabu-barat-laut',
            KEC_DARK_PALETTE['taliabu-barat-laut'],
            'tabona',
            KEC_DARK_PALETTE.tabona,
            'lede',
            KEC_DARK_PALETTE.lede,
            '#0F3D4C',
          ],
          'fill-opacity': 0.24,
        },
      },
      {
        id: 'elevation-zones-fill',
        type: 'fill',
        source: 'elevation-zones',
        layout: { visibility: 'visible' },
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.22,
        },
      },
      {
        id: 'taliabu-hillshade',
        type: 'hillshade',
        source: 'taliabu-dem',
        paint: {
          'hillshade-exaggeration': 0.6,
          'hillshade-shadow-color': '#020617',
          'hillshade-highlight-color': '#2DD4BF',
          'hillshade-accent-color': '#0F766E',
        },
      },
      {
        id: 'elevation-extrusion',
        type: 'fill-extrusion',
        source: 'elevation-zones',
        layout: { visibility: 'none' },
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['*', ['get', 'extrude_height'], 2.2],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.44,
        },
      },
      {
        id: 'kontur-lines',
        type: 'line',
        source: 'kontur',
        minzoom: 9.8,
        layout: { visibility: 'visible', 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['==', ['get', 'is_index'], 1], '#F59E0B', '#D97706'],
          'line-width': ['case', ['==', ['get', 'is_index'], 1], 1.15, 0.55],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 9.8, 0.16, 12, 0.48],
        },
      },
      {
        id: 'danau-fill',
        type: 'fill',
        source: 'danau',
        paint: {
          'fill-color': '#0EA5E9',
          'fill-opacity': 0.78,
          'fill-outline-color': '#38BDF8',
        },
      },
      {
        id: 'sungai-lines',
        type: 'line',
        source: 'sungai',
        minzoom: 9.4,
        layout: { visibility: 'visible', 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#38BDF8',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9.4, 0.65, 13, 1.8],
          'line-opacity': 0.55,
        },
      },
      {
        id: 'permukiman-fill',
        type: 'fill',
        source: 'permukiman',
        minzoom: 10.0,
        paint: {
          'fill-color': '#F43F5E',
          'fill-opacity': 0.55,
          'fill-outline-color': '#FB7185',
        },
      },
      {
        id: 'jalan-lines',
        type: 'line',
        source: 'jalan',
        minzoom: 9.4,
        layout: { visibility: 'visible', 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': [
            'match',
            ['get', 'kelas'],
            'Jalan Lokal',
            '#FBBF24',
            'Jalan Setapak',
            '#64748B',
            '#F59E0B',
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            9.4,
            ['match', ['get', 'kelas'], 'Jalan Lokal', 1.2, 0.65],
            14,
            ['match', ['get', 'kelas'], 'Jalan Lokal', 3.0, 1.8],
          ],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'admin-desa-fill',
        type: 'fill',
        source: 'admin-desa',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': '#14B8A6',
          'fill-opacity': 0.14,
        },
      },
      {
        id: 'admin-desa-line',
        type: 'line',
        source: 'admin-desa',
        layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#FDE047',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 1.5, 13, 2.4],
          'line-opacity': 0.92,
        },
      },
      {
        id: 'admin-desa-labels',
        type: 'symbol',
        source: 'admin-desa',
        layout: {
          visibility: 'none',
          'text-field': ['get', 'nama'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 10, 10.5, 13.5, 12.5],
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#FEF08A',
          'text-halo-color': '#0B1320',
          'text-halo-width': 1.8,
        },
      },
      {
        id: 'admin-kecamatan-line',
        type: 'line',
        source: 'admin-kecamatan',
        paint: {
          'line-color': '#2DD4BF',
          'line-width': ['interpolate', ['linear'], ['zoom'], 8.5, 1.4, 13, 2.6],
          'line-opacity': 0.9,
        },
      },
      {
        id: 'admin-kecamatan-highlight',
        type: 'line',
        source: 'admin-kecamatan',
        filter: ['==', ['get', 'id'], ''],
        paint: {
          'line-color': '#38BDF8',
          'line-width': 3.8,
        },
      },
      {
        id: 'admin-desa-highlight',
        type: 'line',
        source: 'admin-desa',
        filter: ['==', ['get', 'id'], ''],
        paint: {
          'line-color': '#FBBF24',
          'line-width': 3.0,
        },
      },
      {
        id: 'admin-kabupaten-line',
        type: 'line',
        source: 'admin-kabupaten',
        paint: {
          'line-color': '#67E8F9',
          'line-width': 1.8,
          'line-opacity': 0.85,
        },
      },
      {
        id: 'admin-kecamatan-labels',
        type: 'symbol',
        source: 'admin-kecamatan',
        minzoom: 8.2,
        maxzoom: 12.6,
        layout: {
          'text-field': ['get', 'nama'],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8.5, 11, 11.5, 13],
          'text-allow-overlap': false,
          'text-padding': 4,
        },
        paint: {
          'text-color': '#F8FAFC',
          'text-halo-color': '#0B1320',
          'text-halo-width': 2.2,
        },
      },
      {
        id: 'poi-points',
        type: 'symbol',
        source: 'poi-taliabu',
        layout: {
          'icon-image': [
            'match',
            ['get', 'kategori'],
            'pemerintahan',
            'pin-gov',
            'kesehatan',
            'pin-health',
            'topografi',
            ['case', ['>=', ['get', 'elevasi_m'], 120], 'pin-peak', 'pin-lowland'],
            'pin-town',
          ],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 8.5, 0.54, 12, 0.72, 15, 0.88],
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'text-field': ['get', 'nama'],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8.5, 10.5, 13, 12],
          'text-offset': [0, 0.35],
          'text-anchor': 'top',
          'text-optional': true,
          'text-max-width': 10,
        },
        paint: {
          'text-color': '#F1F5F9',
          'text-halo-color': '#0B1320',
          'text-halo-width': 2.0,
        },
      },
    ],
  };
}

export default function TaliabuMapWeb({ initialKecId }: { initialKecId?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);

  const { unit, setUnit, is3D, setIs3D, sidebarOpen, themeMode, palette } = useGeo();
  const { width } = useWindowDimensions();
  const isCompact = width < 860;
  const isMobile = width < 640;

  const [basemap, setBasemap] = useState<BasemapMode>('satellite');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [exaggeration, setExaggeration] = useState(2.8);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('eksplorasi');
  const [activeLevel, setActiveLevel] = useState<AdminLevel>('kabupaten');
  const [selectedKec, setSelectedKec] = useState<Record<string, any> | null>(null);
  const [selectedDesa, setSelectedDesa] = useState<Record<string, any> | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [loadingMap, setLoadingMap] = useState(true);
  const [mapStats, setMapStats] = useState({
    lat: -1.83,
    lon: 124.81,
    zoom: 9.4,
  });

  const [filters, setFilters] = useState<LayerFilters>({
    pemerintahan: true,
    kesehatan: true,
    tempatPenting: true,
    dataran: true,
    gunungBukit: true,
    kontur: true,
    jalanSungai: true,
    permukiman: true,
  });

  const [searchIndex, setSearchIndex] = useState<SearchItem[]>([]);
  const mapLoadedRef = useRef(false);
  const kabFeatureRef = useRef<any>(null);
  const kecFeaturesRef = useRef<any[]>([]);
  const desaFeaturesRef = useRef<any[]>([]);
  const poiFeaturesRef = useRef<any[]>([]);

  const activeLevelRef = useRef(activeLevel);
  activeLevelRef.current = activeLevel;
  const selectedKecRef = useRef(selectedKec);
  selectedKecRef.current = selectedKec;
  const is3DRef = useRef(is3D);
  is3DRef.current = is3D;
  const unitRef = useRef(unit);
  unitRef.current = unit;
  const themeModeRef = useRef(themeMode);
  themeModeRef.current = themeMode;
  const basemapRef = useRef(basemap);
  basemapRef.current = basemap;
  const resetFnRef = useRef<() => void>(() => {});

  const getPopupColors = () =>
    themeModeRef.current === 'dark'
      ? {
          bg: '#0F1826',
          box: '#162235',
          border: 'rgba(148,163,184,0.16)',
          text: '#F8FAFC',
          sub: '#CBD5E1',
          muted: '#94A3B8',
          area: '#2DD4BF',
          pop: '#FBBF24',
          headerBg: 'linear-gradient(135deg,#0D9488,#0F172A)',
          headerSub: '#5EEAD4',
          headerText: '#F8FAFC',
          btnBg: '#1E293B',
          btnText: '#2DD4BF',
        }
      : {
          bg: '#FFFFFF',
          box: '#F8FAFC',
          border: '#E2E8F0',
          text: '#0F172A',
          sub: '#334155',
          muted: '#64748B',
          area: '#0D9488',
          pop: '#D97706',
          headerBg: 'linear-gradient(135deg,#0D9488,#0F766E)',
          headerSub: '#CCFBF1',
          headerText: '#FFFFFF',
          btnBg: '#F1F5F9',
          btnText: '#0F766E',
        };

  const closePopup = useCallback(() => {
    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }
  }, []);

  const showPopupAt = useCallback(
    (lngLat: [number, number], html: string, handlers?: Record<string, () => void>) => {
      const map = mapRef.current;
      if (!map) return;
      closePopup();

      const popup = new Popup({
        className: themeModeRef.current === 'dark' ? 'taliabu-popup-dark' : 'taliabu-popup-light',
        maxWidth: '350px',
        offset: 12,
        closeOnClick: false,
      })
        .setLngLat(lngLat)
        .setHTML(html)
        .addTo(map);

      popupRef.current = popup;

      if (handlers) {
        const el = popup.getElement();
        if (el) {
          el.querySelectorAll<HTMLElement>('[data-action]').forEach((btn: HTMLElement) => {
            const act = btn.dataset.action;
            if (act && handlers[act]) {
              btn.addEventListener('click', (ev: MouseEvent) => {
                ev.stopPropagation();
                handlers[act]();
              });
            }
          });
        }
      }
    },
    [closePopup]
  );

  const openKabupatenPopup = useCallback(
    (lngLat?: [number, number]) => {
      const kab = TALIABU_STATS.kabupaten;
      const curUnit = unitRef.current;
      const pc = getPopupColors();
      const html = `
        <div style="font-family:inherit;background:${pc.bg};color:${pc.text};">
          <div style="background:${pc.headerBg};padding:12px 14px;color:${pc.headerText};">
            <div style="font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${pc.headerSub};">Kabupaten · Maluku Utara</div>
            <div style="font-size:16px;font-weight:800;margin-top:2px;">${escapeHtml(kab.nama)}</div>
            <div style="font-size:11px;opacity:0.9;margin-top:2px;">Ibu Kota: ${escapeHtml(kab.ibukota)} · ${kab.jumlahKecamatan} Kecamatan · ${kab.jumlahDesa} Desa</div>
          </div>
          <div style="padding:12px 14px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">PENDUDUK</div>
              <div style="font-size:15px;font-weight:800;color:${pc.pop};margin-top:2px;">${fmtInt(kab.penduduk)} <span style="font-size:11px;font-weight:500;">jiwa</span></div>
            </div>
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">LUAS WILAYAH</div>
              <div style="font-size:15px;font-weight:800;color:${pc.area};margin-top:2px;">${escapeHtml(formatAreaValue(kab.luasRbiKm2, curUnit))}</div>
            </div>
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">LUAS BPS</div>
              <div style="font-size:12px;font-weight:700;color:${pc.text};margin-top:2px;">${escapeHtml(formatAreaValue(kab.luasBpsKm2, curUnit))}</div>
            </div>
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">PUNCAK TERTINGGI</div>
              <div style="font-size:12px;font-weight:700;color:${pc.pop};margin-top:2px;">${fmtDec(kab.elevasiMaxM, 0)} m dpl</div>
            </div>
          </div>
          <div style="padding:0 14px 12px;font-size:11px;color:${pc.muted};">
            Klik salah satu kecamatan di peta atau panel kiri untuk zoom & eksplorasi desa.
          </div>
        </div>
      `;
      showPopupAt(lngLat ?? INITIAL_CENTER, html);
    },
    [showPopupAt]
  );

  const zoomToKecamatan = useCallback(
    (kecProps: Record<string, any>, clickLngLat?: [number, number]) => {
      const map = mapRef.current;
      if (!map) return;

      setActiveLevel('kecamatan');
      setSelectedKec(kecProps);
      setSelectedDesa(null);

      if (map.getLayer('admin-desa-fill')) {
        map.setLayoutProperty('admin-desa-fill', 'visibility', 'visible');
        map.setLayoutProperty('admin-desa-line', 'visibility', 'visible');
        map.setLayoutProperty('admin-desa-labels', 'visibility', 'visible');
        map.setFilter('admin-desa-fill', ['==', ['get', 'kecamatan_id'], kecProps.id]);
        map.setFilter('admin-desa-line', ['==', ['get', 'kecamatan_id'], kecProps.id]);
        map.setFilter('admin-desa-labels', ['==', ['get', 'kecamatan_id'], kecProps.id]);
      }
      if (map.getLayer('admin-kecamatan-highlight')) {
        map.setFilter('admin-kecamatan-highlight', ['==', ['get', 'id'], kecProps.id]);
      }
      if (map.getLayer('admin-desa-highlight')) {
        map.setFilter('admin-desa-highlight', ['==', ['get', 'id'], '']);
      }

      const bbox = typeof kecProps.bbox === 'string' ? JSON.parse(kecProps.bbox) : kecProps.bbox;
      if (Array.isArray(bbox) && bbox.length === 4) {
        map.fitBounds(
          [
            [bbox[0], bbox[1]],
            [bbox[2], bbox[3]],
          ],
          {
            padding: { top: 96, bottom: 64, left: 48, right: 48 },
            pitch: is3DRef.current ? 58 : 0,
            duration: 720,
            maxZoom: 12.2,
          }
        );
      }

      const center = typeof kecProps.center === 'string' ? JSON.parse(kecProps.center) : kecProps.center;
      const anchor: [number, number] = clickLngLat ?? center ?? INITIAL_CENTER;
      const curUnit = unitRef.current;
      const pc = getPopupColors();

      const html = `
        <div style="font-family:inherit;background:${pc.bg};color:${pc.text};">
          <div style="background:${pc.headerBg};padding:12px 14px;color:${pc.headerText};">
            <div style="font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${pc.headerSub};">Kecamatan · Kab. Pulau Taliabu</div>
            <div style="font-size:16px;font-weight:800;margin-top:2px;">Kec. ${escapeHtml(kecProps.nama)}</div>
            <div style="font-size:11px;opacity:0.9;margin-top:2px;">Ibu Kota: <b>${escapeHtml(kecProps.ibukota)}</b> · ${kecProps.jumlah_desa} Desa</div>
          </div>
          <div style="padding:12px 14px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">JUMLAH PENDUDUK</div>
              <div style="font-size:15px;font-weight:800;color:${pc.pop};margin-top:2px;">${fmtInt(kecProps.penduduk)} <span style="font-size:11px;font-weight:500;">jiwa</span></div>
              <div style="font-size:10px;color:${pc.muted};">${fmtDec(kecProps.kepadatan, 1)} jiwa/km²</div>
            </div>
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">LUAS WILAYAH</div>
              <div style="font-size:14px;font-weight:800;color:${pc.area};margin-top:2px;">${escapeHtml(formatAreaValue(kecProps.luas_rbi_km2, curUnit))}</div>
              <div style="font-size:10px;color:${pc.muted};">BPS: ${escapeHtml(formatAreaValue(kecProps.luas_bps_km2, curUnit))}</div>
            </div>
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">ELEVASI</div>
              <div style="font-size:12px;font-weight:700;color:${pc.pop};margin-top:2px;">${fmtDec(kecProps.elevasi_min, 0)}–${fmtDec(kecProps.elevasi_max, 0)} m</div>
              <div style="font-size:10px;color:${pc.muted};">Rata ${fmtDec(kecProps.elevasi_rata, 0)} m dpl</div>
            </div>
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">INFRASTRUKTUR</div>
              <div style="font-size:12px;font-weight:700;color:${pc.text};margin-top:2px;">${fmtDec(kecProps.jalan_km, 1)} km jalan</div>
              <div style="font-size:10px;color:#0284C7;">${fmtDec(kecProps.sungai_km, 1)} km sungai</div>
            </div>
          </div>
          <div style="padding:0 14px 12px;display:flex;gap:8px;align-items:center;">
            <div style="font-size:11px;color:${pc.muted};flex:1;">Klik area desa / kota di peta untuk zoom lebih dekat.</div>
            <button data-action="reset-kab" style="background:${pc.btnBg};border:1px solid ${pc.border};border-radius:8px;padding:6px 10px;font-size:11px;font-weight:700;color:${pc.btnText};cursor:pointer;">Reset</button>
          </div>
        </div>
      `;

      showPopupAt(anchor, html, {
        'reset-kab': () => resetFnRef.current(),
      });
    },
    [showPopupAt]
  );

  const zoomToDesa = useCallback(
    (desaProps: Record<string, any>, clickLngLat?: [number, number]) => {
      const map = mapRef.current;
      if (!map) return;

      const parentKec = kecFeaturesRef.current.find((f) => f.properties.id === desaProps.kecamatan_id);
      if (parentKec) {
        setSelectedKec(parentKec.properties);
      }
      setActiveLevel('desa');
      setSelectedDesa(desaProps);

      if (map.getLayer('admin-desa-fill')) {
        map.setLayoutProperty('admin-desa-fill', 'visibility', 'visible');
        map.setLayoutProperty('admin-desa-line', 'visibility', 'visible');
        map.setLayoutProperty('admin-desa-labels', 'visibility', 'visible');
        map.setFilter('admin-desa-fill', ['==', ['get', 'kecamatan_id'], desaProps.kecamatan_id]);
        map.setFilter('admin-desa-line', ['==', ['get', 'kecamatan_id'], desaProps.kecamatan_id]);
        map.setFilter('admin-desa-labels', ['==', ['get', 'kecamatan_id'], desaProps.kecamatan_id]);
      }
      if (map.getLayer('admin-kecamatan-highlight')) {
        map.setFilter('admin-kecamatan-highlight', ['==', ['get', 'id'], desaProps.kecamatan_id]);
      }
      if (map.getLayer('admin-desa-highlight')) {
        map.setFilter('admin-desa-highlight', ['==', ['get', 'id'], desaProps.id]);
      }

      const center = typeof desaProps.center === 'string' ? JSON.parse(desaProps.center) : desaProps.center;
      const targetCenter: [number, number] = center ?? clickLngLat ?? INITIAL_CENTER;
      const curUnit = unitRef.current;
      const pc = getPopupColors();

      map.flyTo({
        center: targetCenter,
        zoom: 13.4,
        pitch: is3DRef.current ? 60 : 0,
        duration: 720,
      });

      const html = `
        <div style="font-family:inherit;background:${pc.bg};color:${pc.text};">
          <div style="background:${pc.headerBg};padding:12px 14px;color:${pc.headerText};">
            <div style="font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${pc.headerSub};">${escapeHtml(desaProps.tipe || 'Desa / Kota')} · Kec. ${escapeHtml(desaProps.kecamatan)}</div>
            <div style="font-size:16px;font-weight:800;margin-top:2px;">${escapeHtml(desaProps.nama)}</div>
          </div>
          <div style="padding:12px 14px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">EST. PENDUDUK</div>
              <div style="font-size:15px;font-weight:800;color:${pc.pop};margin-top:2px;">${fmtInt(desaProps.penduduk)} <span style="font-size:11px;font-weight:500;">jiwa</span></div>
              <div style="font-size:10px;color:${pc.muted};">${fmtDec(desaProps.kepadatan, 1)} jiwa/km²</div>
            </div>
            <div style="background:${pc.box};border-radius:10px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">LUAS ZONA</div>
              <div style="font-size:14px;font-weight:800;color:${pc.area};margin-top:2px;">${escapeHtml(formatAreaValue(desaProps.luas_km2, curUnit))}</div>
              <div style="font-size:10px;color:${pc.muted};">Elevasi ${fmtDec(desaProps.elevasi_m, 1)} m dpl</div>
            </div>
          </div>
          <div style="padding:0 14px 10px;font-size:10px;color:${pc.muted};">
            ${escapeHtml(desaProps.sumber || 'RBI-50K & Estimasi Proporsional BPS')}
          </div>
          <div style="padding:0 14px 12px;display:flex;gap:8px;">
            <button data-action="back-kec" style="flex:1;background:${pc.box};border:1px solid ${pc.border};border-radius:8px;padding:6px 10px;font-size:11px;font-weight:700;color:#0284C7;cursor:pointer;">← Kec. ${escapeHtml(desaProps.kecamatan)}</button>
            <button data-action="reset-kab" style="background:${pc.btnBg};border:1px solid ${pc.border};border-radius:8px;padding:6px 10px;font-size:11px;font-weight:600;color:${pc.btnText};cursor:pointer;">Reset</button>
          </div>
        </div>
      `;

      showPopupAt(clickLngLat ?? targetCenter, html, {
        'back-kec': () => {
          if (parentKec) zoomToKecamatan(parentKec.properties);
        },
        'reset-kab': () => resetFnRef.current(),
      });
    },
    [showPopupAt, zoomToKecamatan]
  );

  const resetToKabupaten = useCallback(() => {
    const map = mapRef.current;
    closePopup();
    setActiveLevel('kabupaten');
    setSelectedKec(null);
    setSelectedDesa(null);

    if (map) {
      if (map.getLayer('admin-desa-fill')) {
        map.setLayoutProperty('admin-desa-fill', 'visibility', 'none');
        map.setLayoutProperty('admin-desa-line', 'visibility', 'none');
        map.setLayoutProperty('admin-desa-labels', 'visibility', 'none');
      }
      if (map.getLayer('admin-kecamatan-highlight')) {
        map.setFilter('admin-kecamatan-highlight', ['==', ['get', 'id'], '']);
      }
      if (map.getLayer('admin-desa-highlight')) {
        map.setFilter('admin-desa-highlight', ['==', ['get', 'id'], '']);
      }
      map.fitBounds(TALIABU_BOUNDS, {
        padding: { top: 96, bottom: 50, left: 40, right: 40 },
        pitch: is3DRef.current ? 54 : 0,
        bearing: is3DRef.current ? -14 : 0,
        duration: 720,
      });
    }
  }, [closePopup]);

  resetFnRef.current = resetToKabupaten;

  useEffect(() => {
    if (!initialKecId || kecFeaturesRef.current.length === 0) return;
    const match = kecFeaturesRef.current.find((f) => f.properties.id === initialKecId);
    if (match) {
      zoomToKecamatan(match.properties);
    }
  }, [initialKecId, zoomToKecamatan]);

  const openPoiPopup = useCallback(
    (poiProps: Record<string, any>, lngLat: [number, number]) => {
      const catMeta: Record<string, { label: string; color: string }> = {
        pemerintahan: { label: 'Pusat Pemerintahan', color: '#6D28D9' },
        kesehatan: { label: 'RSUD & Puskesmas', color: '#DC2626' },
        topografi: { label: 'Topografi & Relief', color: '#D97706' },
        kota_desa: { label: 'Tempat Penting / Kota', color: '#0284C7' },
      };
      const meta = catMeta[poiProps.kategori] ?? { label: 'Lokasi', color: '#0D9488' };
      const curUnit = unitRef.current;
      const pc = getPopupColors();

      const extraStats =
        poiProps.luas_km2 && poiProps.penduduk
          ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
              <div style="background:${pc.box};border-radius:8px;padding:7px 9px;border:1px solid ${pc.border};">
                <div style="font-size:10px;color:${pc.muted};font-weight:600;">PENDUDUK</div>
                <div style="font-size:13px;font-weight:700;color:${pc.pop};">${fmtInt(poiProps.penduduk)} jiwa</div>
              </div>
              <div style="background:${pc.box};border-radius:8px;padding:7px 9px;border:1px solid ${pc.border};">
                <div style="font-size:10px;color:${pc.muted};font-weight:600;">LUAS WILAYAH</div>
                <div style="font-size:13px;font-weight:700;color:${pc.area};">${escapeHtml(formatAreaValue(poiProps.luas_km2, curUnit))}</div>
              </div>
            </div>`
          : '';

      const html = `
        <div style="font-family:inherit;background:${pc.bg};color:${pc.text};">
          <div style="background:${meta.color};padding:12px 14px;color:#fff;">
            <div style="font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;opacity:0.92;">${escapeHtml(meta.label)} · ${escapeHtml(poiProps.subkategori || '')}</div>
            <div style="font-size:15px;font-weight:800;margin-top:2px;">${escapeHtml(poiProps.nama)}</div>
            ${poiProps.kecamatan ? `<div style="font-size:11px;opacity:0.92;margin-top:2px;">Kec. ${escapeHtml(poiProps.kecamatan)}</div>` : ''}
          </div>
          <div style="padding:12px 14px;">
            <div style="font-size:12px;color:${pc.sub};line-height:1.45;">${escapeHtml(poiProps.deskripsi)}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
              <div style="background:${pc.box};border-radius:8px;padding:7px 9px;border:1px solid ${pc.border};">
                <div style="font-size:10px;color:${pc.muted};font-weight:600;">ELEVASI</div>
                <div style="font-size:13px;font-weight:700;color:${pc.pop};">${fmtDec(poiProps.elevasi_m, 1)} m dpl</div>
              </div>
              <div style="background:${pc.box};border-radius:8px;padding:7px 9px;border:1px solid ${pc.border};">
                <div style="font-size:10px;color:${pc.muted};font-weight:600;">KETINGGIAN</div>
                <div style="font-size:11px;font-weight:700;color:${pc.text};">${escapeHtml(poiProps.zona_ketinggian || '')}</div>
              </div>
            </div>
            ${extraStats}
            <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:10px;color:${pc.muted};">${fmtDec(poiProps.lat, 4)}°, ${fmtDec(poiProps.lon, 4)}°</span>
              <button data-action="zoom-poi" style="background:#14B8A6;color:#042F2E;border:none;border-radius:8px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer;">Zoom Dekat</button>
            </div>
          </div>
        </div>
      `;

      showPopupAt(lngLat, html, {
        'zoom-poi': () => {
          mapRef.current?.flyTo({
            center: lngLat,
            zoom: 14.2,
            pitch: is3DRef.current ? 62 : 0,
            duration: 700,
          });
        },
      });
    },
    [showPopupAt]
  );

  const openElevationPopup = useCallback(
    (elevProps: Record<string, any>, lngLat: [number, number]) => {
      const curUnit = unitRef.current;
      const pc = getPopupColors();
      const html = `
        <div style="font-family:inherit;background:${pc.bg};color:${pc.text};">
          <div style="background:${escapeHtml(elevProps.color || '#D97706')};padding:12px 14px;color:#fff;">
            <div style="font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;opacity:0.92;">Zona Kontur & Topografi 3D</div>
            <div style="font-size:15px;font-weight:800;margin-top:2px;">${escapeHtml(elevProps.nama)}</div>
          </div>
          <div style="padding:12px 14px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="background:${pc.box};border-radius:8px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">LUAS ZONA</div>
              <div style="font-size:14px;font-weight:800;color:${pc.area};">${escapeHtml(formatAreaValue(elevProps.luas_km2, curUnit))}</div>
            </div>
            <div style="background:${pc.box};border-radius:8px;padding:8px 10px;border:1px solid ${pc.border};">
              <div style="font-size:10px;color:${pc.muted};font-weight:600;">PROPORSI PULAU</div>
              <div style="font-size:14px;font-weight:800;color:${pc.pop};">${fmtDec(elevProps.persen, 1)}%</div>
              <div style="font-size:10px;color:${pc.muted};">${elevProps.elev_min}–${elevProps.elev_max} m dpl</div>
            </div>
          </div>
        </div>
      `;
      showPopupAt(lngLat, html);
    },
    [showPopupAt]
  );

  const syncMapVisuals = useCallback(
    (map: MapLibreMap, mode: BasemapMode, theme: 'dark' | 'light') => {
      if (!map.getLayer('background-ocean')) return;
      const isDark = theme === 'dark';

      map.setPaintProperty('background-ocean', 'background-color', isDark ? '#131820' : '#E1F0F8');
      map.setPaintProperty('kabupaten-land-base', 'fill-color', isDark ? '#0C2634' : '#EEF6EC');
      map.setPaintProperty('admin-kecamatan-fill', 'fill-color', buildKecFillExpr(theme));
      map.setPaintProperty('admin-kecamatan-line', 'line-color', isDark ? '#2DD4BF' : '#0F766E');
      map.setPaintProperty('admin-desa-line', 'line-color', isDark ? '#FDE047' : '#0F766E');
      map.setPaintProperty('admin-desa-labels', 'text-color', isDark ? '#FEF08A' : '#0F172A');
      map.setPaintProperty(
        'admin-desa-labels',
        'text-halo-color',
        isDark ? '#0B1320' : '#FFFFFF'
      );
      map.setPaintProperty('admin-kabupaten-line', 'line-color', isDark ? '#67E8F9' : '#0F172A');
      map.setPaintProperty('admin-kecamatan-labels', 'text-color', isDark ? '#F8FAFC' : '#0F172A');
      map.setPaintProperty(
        'admin-kecamatan-labels',
        'text-halo-color',
        isDark ? '#0B1320' : '#FFFFFF'
      );
      map.setPaintProperty('poi-points', 'text-color', isDark ? '#F1F5F9' : '#0F172A');
      map.setPaintProperty('poi-points', 'text-halo-color', isDark ? '#0B1320' : '#FFFFFF');
      map.setPaintProperty(
        'taliabu-hillshade',
        'hillshade-shadow-color',
        isDark ? '#020617' : '#334155'
      );
      map.setPaintProperty(
        'taliabu-hillshade',
        'hillshade-highlight-color',
        isDark ? '#2DD4BF' : '#FFFBEB'
      );

      if (mode === 'darkgrid') {
        map.setLayoutProperty('base-osm-streets', 'visibility', 'none');
        map.setLayoutProperty('base-satellite', 'visibility', 'none');
        map.setLayoutProperty('kabupaten-land-base', 'visibility', 'visible');
        map.setPaintProperty('admin-kecamatan-fill', 'fill-opacity', isDark ? 0.72 : 0.22);
      } else if (mode === 'darkstreets') {
        map.setLayoutProperty('base-osm-streets', 'visibility', 'visible');
        map.setPaintProperty('base-osm-streets', 'raster-opacity', isDark ? 0.45 : 0.85);
        map.setLayoutProperty('base-satellite', 'visibility', 'none');
        map.setLayoutProperty('kabupaten-land-base', 'visibility', 'none');
        map.setPaintProperty('admin-kecamatan-fill', 'fill-opacity', isDark ? 0.42 : 0.16);
      } else {
        map.setLayoutProperty('base-osm-streets', 'visibility', 'none');
        map.setLayoutProperty('base-satellite', 'visibility', 'visible');
        map.setLayoutProperty('kabupaten-land-base', 'visibility', 'none');
        map.setPaintProperty('admin-kecamatan-fill', 'fill-opacity', 0.24);
      }
    },
    []
  );

  // Initialize MapLibre once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (typeof window !== 'undefined') {
      setWorkerUrl(`${window.location.origin}/data/maplibre-gl-worker.js`);
    }

    const map = new MapLibreMap({
      container,
      style: buildInitialStyle(),
      center: INITIAL_CENTER,
      zoom: 9.4,
      minZoom: 8.2,
      maxZoom: 16.5,
      maxBounds: [
        [123.55, -2.65],
        [126.05, -1.05],
      ],
      pitch: 0,
      bearing: 0,
      maxPitch: 75,
      attributionControl: { compact: true },
    });

    map.addControl(new ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');
    mapRef.current = map;

    let cancelled = false;

    const updateStatusBar = () => {
      const c = map.getCenter();
      setMapStats({
        lat: c.lat,
        lon: c.lng,
        zoom: map.getZoom(),
      });
    };
    map.on('move', updateStatusBar);
    map.on('zoom', updateStatusBar);

    map.on('load', async () => {
      if (cancelled) return;
      mapLoadedRef.current = true;
      syncMapVisuals(map, basemapRef.current, themeModeRef.current);

      map.addImage('pin-gov', makePinIcon('#7C3AED', '🏛'), { pixelRatio: 2 });
      map.addImage('pin-health', makePinIcon('#EF4444', '+'), { pixelRatio: 2 });
      map.addImage('pin-peak', makePinIcon('#F59E0B', '▲'), { pixelRatio: 2 });
      map.addImage('pin-lowland', makePinIcon('#10B981', '▼'), { pixelRatio: 2 });
      map.addImage('pin-town', makePinIcon('#0EA5E9', '●'), { pixelRatio: 2 });

      try {
        const [kab, kec, desa, poi, elev, perm, danau] = await Promise.all([
          fetch('/data/admin_kabupaten.geojson').then((r) => r.json()),
          fetch('/data/admin_kecamatan.geojson').then((r) => r.json()),
          fetch('/data/admin_desa.geojson').then((r) => r.json()),
          fetch('/data/poi_taliabu.geojson').then((r) => r.json()),
          fetch('/data/elevation_zones.geojson').then((r) => r.json()),
          fetch('/data/permukiman.geojson').then((r) => r.json()),
          fetch('/data/danau.geojson').then((r) => r.json()),
        ]);

        if (cancelled) return;

        kabFeatureRef.current = kab.features?.[0] ?? null;
        kecFeaturesRef.current = kec.features ?? [];
        desaFeaturesRef.current = desa.features ?? [];
        poiFeaturesRef.current = poi.features ?? [];

        (map.getSource('admin-kabupaten') as GeoJSONSource)?.setData(kab);
        (map.getSource('admin-kecamatan') as GeoJSONSource)?.setData(kec);
        (map.getSource('admin-desa') as GeoJSONSource)?.setData(desa);
        (map.getSource('poi-taliabu') as GeoJSONSource)?.setData(poi);
        (map.getSource('elevation-zones') as GeoJSONSource)?.setData(elev);
        (map.getSource('permukiman') as GeoJSONSource)?.setData(perm);
        (map.getSource('danau') as GeoJSONSource)?.setData(danau);

        const items: SearchItem[] = [];
        if (kabFeatureRef.current) {
          const p = kabFeatureRef.current.properties;
          items.push({
            id: p.id,
            title: p.nama,
            subtitle: `Kabupaten · ${fmtInt(p.penduduk)} jiwa · ${fmtDec(p.luas_rbi_km2)} km²`,
            kind: 'kabupaten',
            center: p.center,
            bbox: p.bbox,
            properties: p,
          });
        }
        for (const f of kecFeaturesRef.current) {
          const p = f.properties;
          items.push({
            id: `kec-${p.id}`,
            title: `Kec. ${p.nama}`,
            subtitle: `Kota ${p.ibukota} · ${p.jumlah_desa} desa · ${fmtInt(p.penduduk)} jiwa`,
            kind: 'kecamatan',
            center: p.center,
            bbox: p.bbox,
            properties: p,
          });
        }
        for (const f of desaFeaturesRef.current) {
          const p = f.properties;
          items.push({
            id: `desa-${p.id}`,
            title: p.nama,
            subtitle: `${p.tipe} · Kec. ${p.kecamatan} · ${fmtDec(p.luas_km2)} km²`,
            kind: 'desa',
            center: p.center,
            bbox: p.bbox,
            properties: p,
          });
        }
        for (const f of poiFeaturesRef.current) {
          const p = f.properties;
          if (p.kategori === 'kota_desa') continue;
          items.push({
            id: `poi-${p.id}`,
            title: p.nama,
            subtitle: `${p.subkategori}${p.kecamatan ? ` · Kec. ${p.kecamatan}` : ''} · ${fmtDec(p.elevasi_m, 0)} m`,
            kind: 'poi',
            center: [p.lon, p.lat],
            properties: p,
          });
        }
        setSearchIndex(items);

        map.fitBounds(TALIABU_BOUNDS, {
          padding: { top: 96, bottom: 52, left: 40, right: 40 },
          duration: 450,
        });
        setLoadingMap(false);

        if (initialKecId) {
          const targetKec = kecFeaturesRef.current.find((f) => f.properties.id === initialKecId);
          if (targetKec) {
            setTimeout(() => zoomToKecamatan(targetKec.properties), 320);
          }
        }

        // Lazy load line overlays for snappy first frame
        setTimeout(async () => {
          if (cancelled) return;
          const [jalan, sungai, kontur] = await Promise.all([
            fetch('/data/jalan.geojson').then((r) => r.json()),
            fetch('/data/sungai.geojson').then((r) => r.json()),
            fetch('/data/kontur.geojson').then((r) => r.json()),
          ]);
          if (cancelled) return;
          (map.getSource('jalan') as GeoJSONSource)?.setData(jalan);
          (map.getSource('sungai') as GeoJSONSource)?.setData(sungai);
          (map.getSource('kontur') as GeoJSONSource)?.setData(kontur);
        }, 160);
      } catch (err) {
        console.error('Gagal memuat data RBI-50K:', err);
        setLoadingMap(false);
      }
    });

    const interactiveLayers = [
      'poi-points',
      'admin-desa-fill',
      'admin-kecamatan-fill',
      'elevation-zones-fill',
      'elevation-extrusion',
    ];
    map.on('mousemove', (e: MapMouseEvent) => {
      const hits = map.queryRenderedFeatures(e.point, {
        layers: interactiveLayers.filter((id) => map.getLayer(id)),
      });
      map.getCanvas().style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    });

    map.on('click', (e: MapMouseEvent) => {
      const clickLngLat: [number, number] = [e.lngLat.lng, e.lngLat.lat];

      const poiHits = map.queryRenderedFeatures(e.point, {
        layers: ['poi-points'].filter((id) => map.getLayer(id)),
      });
      if (poiHits.length > 0) {
        const props = poiHits[0].properties || {};
        if (props.kategori === 'kota_desa' && props.desa_id) {
          const desaMatch = desaFeaturesRef.current.find((f) => f.properties.id === props.desa_id);
          if (desaMatch) {
            zoomToDesa(desaMatch.properties, clickLngLat);
            return;
          }
        }
        openPoiPopup(props, clickLngLat);
        return;
      }

      if (activeLevelRef.current !== 'kabupaten' || map.getZoom() >= 11.2) {
        const desaHits = map.queryRenderedFeatures(e.point, {
          layers: ['admin-desa-fill'].filter((id) => map.getLayer(id)),
        });
        if (desaHits.length > 0) {
          const dId = desaHits[0].properties?.id;
          const desaMatch = desaFeaturesRef.current.find((f) => f.properties.id === dId);
          if (desaMatch) {
            zoomToDesa(desaMatch.properties, clickLngLat);
            return;
          }
        }
      }

      const kecHits = map.queryRenderedFeatures(e.point, {
        layers: ['admin-kecamatan-fill'].filter((id) => map.getLayer(id)),
      });
      if (kecHits.length > 0) {
        const kId = kecHits[0].properties?.id;
        const kecMatch = kecFeaturesRef.current.find((f) => f.properties.id === kId);
        if (kecMatch) {
          if (
            is3DRef.current &&
            selectedKecRef.current?.id === kId &&
            map.getLayer('elevation-extrusion')
          ) {
            const elevHits = map.queryRenderedFeatures(e.point, {
              layers: ['elevation-extrusion'],
            });
            if (elevHits.length > 0) {
              openElevationPopup(elevHits[0].properties || {}, clickLngLat);
              return;
            }
          }
          zoomToKecamatan(kecMatch.properties, clickLngLat);
          return;
        }
      }

      const elevHits = map.queryRenderedFeatures(e.point, {
        layers: ['elevation-extrusion', 'elevation-zones-fill'].filter((id) => map.getLayer(id)),
      });
      if (elevHits.length > 0) {
        openElevationPopup(elevHits[0].properties || {}, clickLngLat);
        return;
      }

      const kabHits = map.queryRenderedFeatures(e.point, {
        layers: ['kabupaten-land-base'].filter((id) => map.getLayer(id)),
      });
      if (kabHits.length > 0) {
        openKabupatenPopup(clickLngLat);
      }
    });

    return () => {
      cancelled = true;
      mapLoadedRef.current = false;
      closePopup();
      map.remove();
      mapRef.current = null;
    };
  }, [
    closePopup,
    initialKecId,
    openElevationPopup,
    openKabupatenPopup,
    openPoiPopup,
    syncMapVisuals,
    zoomToDesa,
    zoomToKecamatan,
  ]);

  // Resize MapLibre smoothly when sidebar collapses/expands or screen resizes
  useEffect(() => {
    const timer = setTimeout(() => {
      mapRef.current?.resize();
    }, 60);
    return () => clearTimeout(timer);
  }, [sidebarOpen, isCompact, mobileSheetOpen]);

  // Sync Basemap & Dark/Light Theme on MapLibre layers (never gated on isStyleLoaded!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    syncMapVisuals(map, basemap, themeMode);
  }, [basemap, themeMode, syncMapVisuals]);

  // Sync 2D / 3D Mode (smooth terrain mesh so desa/kecamatan lines drape visibly on top)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    if (map.getLayer('elevation-extrusion')) {
      map.setLayoutProperty('elevation-extrusion', 'visibility', 'none');
    }

    if (is3D) {
      map.setTerrain({ source: 'taliabu-dem', exaggeration });
      if (map.getLayer('elevation-zones-fill')) {
        map.setPaintProperty('elevation-zones-fill', 'fill-opacity', 0.42);
      }
      if (map.getLayer('taliabu-hillshade')) {
        map.setPaintProperty('taliabu-hillshade', 'hillshade-exaggeration', 0.9);
      }
      map.easeTo({
        pitch: 58,
        bearing: map.getBearing() === 0 ? -15 : map.getBearing(),
        duration: 720,
      });
    } else {
      map.setTerrain(null);
      if (map.getLayer('elevation-zones-fill')) {
        map.setPaintProperty('elevation-zones-fill', 'fill-opacity', 0.22);
      }
      if (map.getLayer('taliabu-hillshade')) {
        map.setPaintProperty('taliabu-hillshade', 'hillshade-exaggeration', 0.55);
      }
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 620,
      });
    }
  }, [is3D, exaggeration]);

  // Sync POI & Vector Filters
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    const allowedCats: string[] = [];
    if (filters.pemerintahan) allowedCats.push('pemerintahan');
    if (filters.kesehatan) allowedCats.push('kesehatan');
    if (filters.tempatPenting) allowedCats.push('kota_desa');
    if (filters.dataran || filters.gunungBukit) allowedCats.push('topografi');

    if (map.getLayer('poi-points')) {
      if (allowedCats.length === 0) {
        map.setLayoutProperty('poi-points', 'visibility', 'none');
      } else {
        map.setLayoutProperty('poi-points', 'visibility', 'visible');
        // Combine category filter with topografi elevation subfilter
        if (filters.dataran && filters.gunungBukit) {
          map.setFilter('poi-points', ['in', ['get', 'kategori'], ['literal', allowedCats]]);
        } else if (filters.gunungBukit && !filters.dataran) {
          map.setFilter('poi-points', [
            'any',
            ['in', ['get', 'kategori'], ['literal', allowedCats.filter((c) => c !== 'topografi')]],
            ['all', ['==', ['get', 'kategori'], 'topografi'], ['>=', ['get', 'elevasi_m'], 120]],
          ]);
        } else if (filters.dataran && !filters.gunungBukit) {
          map.setFilter('poi-points', [
            'any',
            ['in', ['get', 'kategori'], ['literal', allowedCats.filter((c) => c !== 'topografi')]],
            ['all', ['==', ['get', 'kategori'], 'topografi'], ['<', ['get', 'elevasi_m'], 120]],
          ]);
        } else {
          map.setFilter('poi-points', ['in', ['get', 'kategori'], ['literal', allowedCats]]);
        }
      }
    }

    if (map.getLayer('elevation-zones-fill')) {
      map.setLayoutProperty('elevation-zones-fill', 'visibility', filters.dataran ? 'visible' : 'none');
    }
    if (map.getLayer('kontur-lines')) {
      map.setLayoutProperty('kontur-lines', 'visibility', filters.kontur ? 'visible' : 'none');
    }
    for (const lid of ['jalan-lines', 'sungai-lines']) {
      if (map.getLayer(lid)) {
        map.setLayoutProperty(lid, 'visibility', filters.jalanSungai ? 'visible' : 'none');
      }
    }
    for (const lid of ['permukiman-fill', 'danau-fill']) {
      if (map.getLayer(lid)) {
        map.setLayoutProperty(lid, 'visibility', filters.permukiman ? 'visible' : 'none');
      }
    }
  }, [filters]);

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchIndex
      .filter((item) => item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q))
      .slice(0, 10);
  }, [searchQuery, searchIndex]);

  const activeKecDesaList = useMemo(() => {
    if (!selectedKec) return [];
    return desaFeaturesRef.current
      .filter((f) => f.properties.kecamatan_id === selectedKec.id)
      .map((f) => f.properties)
      .sort((a, b) => b.penduduk - a.penduduk);
  }, [selectedKec]);

  const handleSelectSearch = (item: SearchItem) => {
    setShowSearchResults(false);
    setMobileSheetOpen(false);
    setSearchQuery(item.title);
    if (item.kind === 'kabupaten') {
      resetToKabupaten();
      setTimeout(() => openKabupatenPopup(item.center), 350);
    } else if (item.kind === 'kecamatan') {
      zoomToKecamatan(item.properties);
    } else if (item.kind === 'desa') {
      zoomToDesa(item.properties);
    } else if (item.kind === 'poi') {
      mapRef.current?.flyTo({
        center: item.center,
        zoom: 13.8,
        pitch: is3D ? 60 : 0,
        duration: 720,
      });
      setTimeout(() => openPoiPopup(item.properties, item.center), 420);
    }
  };

  const toggleFilter = (key: keyof LayerFilters) => {
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeRegionLabel = selectedDesa
    ? 'DESA / KOTA AKTIF'
    : selectedKec
    ? 'KECAMATAN AKTIF'
    : 'KABUPATEN AKTIF';

  const activeRegionName = selectedDesa
    ? selectedDesa.nama
    : selectedKec
    ? `Kec. ${selectedKec.nama}`
    : TALIABU_STATS.kabupaten.nama;

  const activePopulation = selectedDesa
    ? selectedDesa.penduduk
    : selectedKec
    ? selectedKec.penduduk
    : TALIABU_STATS.kabupaten.penduduk;

  const activeAreaKm2 = selectedDesa
    ? selectedDesa.luas_km2
    : selectedKec
    ? selectedKec.luas_rbi_km2
    : TALIABU_STATS.kabupaten.luasRbiKm2;

  const activeBadge = selectedDesa
    ? `${fmtDec(selectedDesa.elevasi_m, 0)} m`
    : selectedKec
    ? `${selectedKec.jumlah_desa} desa`
    : `${fmtDec(TALIABU_STATS.kabupaten.kepadatan, 1)}/km²`;

  const renderSearchBox = () => (
    <View style={styles.sidebarSearchWrap}>
      <View
        style={[
          styles.searchCard,
          isCompact && styles.searchCardMobile,
          { backgroundColor: isCompact ? palette.bgCard : palette.bgElevated, borderColor: palette.border },
        ]}>
        <Ionicons name="search" size={16} color={palette.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={(txt) => {
            setSearchQuery(txt);
            setShowSearchResults(true);
          }}
          onFocus={() => setShowSearchResults(true)}
          placeholder="Cari kecamatan, desa, RSUD, kantor..."
          placeholderTextColor={palette.textMuted}
          style={[styles.searchInput, { color: palette.textPrimary }]}
        />
        {searchQuery.length > 0 ? (
          <Pressable
            onPress={() => {
              setSearchQuery('');
              setShowSearchResults(false);
            }}>
            <Ionicons name="close-circle" size={17} color={palette.textMuted} />
          </Pressable>
        ) : isCompact ? (
          <Pressable
            onPress={() => {
              setSidebarTab('layers');
              setMobileSheetOpen(true);
            }}
            style={styles.searchActionBtn}>
            <Ionicons name="layers-outline" size={17} color={palette.accentBright} />
          </Pressable>
        ) : null}
      </View>

      {showSearchResults && filteredSearch.length > 0 && (
        <View
          style={[
            styles.searchDropdown,
            { backgroundColor: palette.bgCard, borderColor: palette.borderAccent },
          ]}>
          <ScrollView style={{ maxHeight: 230 }}>
            {filteredSearch.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => handleSelectSearch(item)}
                style={({ pressed }) => [
                  styles.searchItem,
                  { borderBottomColor: palette.border },
                  pressed && { backgroundColor: palette.bgElevated },
                ]}>
                <Text style={[styles.searchItemTitle, { color: palette.textPrimary }]}>
                  {item.title}
                </Text>
                <Text style={[styles.searchItemSub, { color: palette.textMuted }]}>
                  {item.subtitle}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  const renderPanelContent = () => (
    <>
      {/* Sidebar Sub-tabs: Eksplorasi Wilayah | Layer RBI-50K */}
      <View
        style={[
          styles.sidebarTabs,
          { backgroundColor: palette.bgElevated, borderColor: palette.border },
        ]}>
        <Pressable
          onPress={() => setSidebarTab('eksplorasi')}
          style={[
            styles.sidebarTabBtn,
            sidebarTab === 'eksplorasi' && { backgroundColor: palette.bgCard },
          ]}>
          <Text
            style={[
              styles.sidebarTabText,
              { color: sidebarTab === 'eksplorasi' ? palette.textPrimary : palette.textMuted },
              sidebarTab === 'eksplorasi' && { fontWeight: '700' },
            ]}>
            Eksplorasi Wilayah
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSidebarTab('layers')}
          style={[
            styles.sidebarTabBtn,
            sidebarTab === 'layers' && { backgroundColor: palette.bgCard },
          ]}>
          <Text
            style={[
              styles.sidebarTabText,
              { color: sidebarTab === 'layers' ? palette.textPrimary : palette.textMuted },
              sidebarTab === 'layers' && { fontWeight: '700' },
            ]}>
            Layer RBI-50K
          </Text>
        </Pressable>
      </View>

      {sidebarTab === 'eksplorasi' ? (
        <ScrollView style={styles.sidebarScroll} contentContainerStyle={styles.sidebarScrollInner}>
          {/* Active Region Card */}
          <View
            style={[
              styles.activeRegionCard,
              { backgroundColor: palette.bgElevated, borderColor: palette.borderAccent },
            ]}>
            <View style={styles.activeRegionTop}>
              <Text style={[styles.activeRegionEyebrow, { color: palette.accentBright }]}>
                {activeRegionLabel}
              </Text>
              <Text style={[styles.activeRegionBadge, { color: palette.textMuted }]}>
                {activeBadge}
              </Text>
            </View>
            <Text style={[styles.activeRegionName, { color: palette.textPrimary }]}>
              {activeRegionName}
            </Text>

            <View style={styles.activeStatRow}>
              <View
                style={[
                  styles.activeStatBox,
                  { backgroundColor: palette.bgSurface, borderColor: palette.border },
                ]}>
                <Text style={[styles.activeStatLabel, { color: palette.textMuted }]}>Penduduk</Text>
                <Text style={[styles.activeStatPop, { color: palette.popAccent }]}>
                  {fmtInt(activePopulation)} jiwa
                </Text>
              </View>
              <View
                style={[
                  styles.activeStatBox,
                  { backgroundColor: palette.bgSurface, borderColor: palette.border },
                ]}>
                <Text style={[styles.activeStatLabel, { color: palette.textMuted }]}>
                  Luas Wilayah
                </Text>
                <Text style={[styles.activeStatArea, { color: palette.accentBright }]}>
                  {formatAreaValue(activeAreaKm2, unit)}
                </Text>
              </View>
            </View>
          </View>

          {/* List Header */}
          <View style={styles.listHeaderRow}>
            <Text style={[styles.listHeaderTitle, { color: palette.textSecondary }]}>
              {selectedKec
                ? `DESA & KOTA (${activeKecDesaList.length})`
                : '8 KECAMATAN PULAU TALIABU'}
            </Text>
            {selectedKec ? (
              <Pressable
                onPress={() => {
                  resetToKabupaten();
                  if (isCompact) setMobileSheetOpen(false);
                }}>
                <Text style={[styles.listHeaderAction, { color: palette.accentBright }]}>
                  ← Semua Kec.
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.listHeaderHint, { color: palette.textMuted }]}>
                Klik untuk zoom
              </Text>
            )}
          </View>

          {/* Region List */}
          <View style={styles.regionList}>
            {selectedKec
              ? activeKecDesaList.map((d) => {
                  const isSel = selectedDesa?.id === d.id;
                  return (
                    <Pressable
                      key={d.id}
                      onPress={() => {
                        zoomToDesa(d);
                        if (isCompact) setMobileSheetOpen(false);
                      }}
                      style={({ pressed }) => [
                        styles.regionRow,
                        {
                          backgroundColor: palette.bgElevated,
                          borderColor: isSel ? palette.accentBright : palette.border,
                        },
                        pressed && { opacity: 0.85 },
                      ]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.regionRowTitle, { color: palette.textPrimary }]}>
                          {d.nama}
                        </Text>
                        <Text style={[styles.regionRowSub, { color: palette.textMuted }]}>
                          {d.tipe} · {fmtDec(d.elevasi_m, 0)} m dpl
                        </Text>
                      </View>
                      <View style={styles.regionRowRight}>
                        <Text style={[styles.regionRowArea, { color: palette.accentBright }]}>
                          {formatAreaValue(d.luas_km2, unit)}
                        </Text>
                        <Text style={[styles.regionRowPop, { color: palette.popAccent }]}>
                          {fmtInt(d.penduduk)} jiwa
                        </Text>
                      </View>
                    </Pressable>
                  );
                })
              : TALIABU_STATS.kecamatan.map((k) => (
                  <Pressable
                    key={k.id}
                    onPress={() => {
                      zoomToKecamatan(k);
                      if (isCompact) setMobileSheetOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.regionRow,
                      { backgroundColor: palette.bgElevated, borderColor: palette.border },
                      pressed && { opacity: 0.85 },
                    ]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.regionRowTitle, { color: palette.textPrimary }]}>
                        Kec. {k.nama}
                      </Text>
                      <Text style={[styles.regionRowSub, { color: palette.textMuted }]}>
                        Kota {k.ibukota} · {k.jumlah_desa} desa
                      </Text>
                    </View>
                    <View style={styles.regionRowRight}>
                      <Text style={[styles.regionRowArea, { color: palette.accentBright }]}>
                        {formatAreaValue(k.luas_rbi_km2, unit)}
                      </Text>
                      <Text style={[styles.regionRowPop, { color: palette.popAccent }]}>
                        {fmtInt(k.penduduk)} jiwa
                      </Text>
                    </View>
                  </Pressable>
                ))}
          </View>
        </ScrollView>
      ) : (
        <ScrollView style={styles.sidebarScroll} contentContainerStyle={styles.sidebarScrollInner}>
          {isMobile && (
            <>
              <Text style={[styles.layerSectionLabel, { color: palette.textSecondary }]}>
                SATUAN LUAS WILAYAH
              </Text>
              <View style={styles.exagRow}>
                {(
                  [
                    ['km2', 'km²'],
                    ['ha', 'Hektar'],
                    ['m2', 'm²'],
                  ] as [AreaUnit, string][]
                ).map(([val, lbl]) => (
                  <Pressable
                    key={val}
                    onPress={() => setUnit(val)}
                    style={[
                      styles.exagBtn,
                      {
                        backgroundColor: unit === val ? palette.accent : palette.bgElevated,
                        borderColor: unit === val ? palette.accentBright : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.exagText,
                        { color: unit === val ? palette.accentTextOn : palette.textMuted },
                      ]}>
                      {lbl}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <Text
            style={[
              styles.layerSectionLabel,
              { color: palette.textSecondary, marginTop: isMobile ? 10 : 0 },
            ]}>
            GAYA PETA DASAR
          </Text>
          <View style={styles.basemapGroup}>
            {(
              [
                ['satellite', 'Citra Satelit (Esri)'],
                ['darkgrid', 'Solid Topografi RBI'],
                ['darkstreets', 'Peta Jalan (OSM)'],
              ] as [BasemapMode, string][]
            ).map(([m, lbl]) => (
              <Pressable
                key={m}
                onPress={() => setBasemap(m)}
                style={[
                  styles.basemapBtn,
                  {
                    backgroundColor: basemap === m ? `${palette.accent}22` : palette.bgElevated,
                    borderColor: basemap === m ? palette.accent : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.basemapBtnText,
                    { color: basemap === m ? palette.accentBright : palette.textSecondary },
                    basemap === m && { fontWeight: '700' },
                  ]}>
                  {lbl}
                </Text>
              </Pressable>
            ))}
          </View>

          {is3D && (
            <>
              <Text
                style={[
                  styles.layerSectionLabel,
                  { color: palette.textSecondary, marginTop: 12 },
                ]}>
                TONJOLAN KONTUR 3D (EXAGGERATION)
              </Text>
              <View style={styles.exagRow}>
                {[2.0, 2.8, 3.8].map((v) => (
                  <Pressable
                    key={v}
                    onPress={() => setExaggeration(v)}
                    style={[
                      styles.exagBtn,
                      {
                        backgroundColor: exaggeration === v ? palette.accent : palette.bgElevated,
                        borderColor: exaggeration === v ? palette.accentBright : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.exagText,
                        { color: exaggeration === v ? palette.accentTextOn : palette.textMuted },
                      ]}>
                      {v}x
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <Text
            style={[styles.layerSectionLabel, { color: palette.textSecondary, marginTop: 12 }]}>
            LAYER RBI-50K
          </Text>
          <View style={styles.switchList}>
            <LayerSwitch
              label="Garis Kontur (100 m)"
              value={filters.kontur}
              onChange={() => toggleFilter('kontur')}
            />
            <LayerSwitch
              label="Zona Dataran Tinggi & Rendah"
              value={filters.dataran}
              onChange={() => toggleFilter('dataran')}
            />
            <LayerSwitch
              label="Jaringan Jalan & Sungai"
              value={filters.jalanSungai}
              onChange={() => toggleFilter('jalanSungai')}
            />
            <LayerSwitch
              label="Permukiman & Danau"
              value={filters.permukiman}
              onChange={() => toggleFilter('permukiman')}
            />
            <LayerSwitch
              label="Kantor Pemerintah & Pelabuhan"
              value={filters.pemerintahan}
              onChange={() => toggleFilter('pemerintahan')}
            />
            <LayerSwitch
              label="RSUD Bobong & 8 Puskesmas"
              value={filters.kesehatan}
              onChange={() => toggleFilter('kesehatan')}
            />
            <LayerSwitch
              label="Gunung & Bukit"
              value={filters.gunungBukit}
              onChange={() => toggleFilter('gunungBukit')}
            />
          </View>
        </ScrollView>
      )}
    </>
  );

  return (
    <View style={[styles.layoutRow, { backgroundColor: palette.bgPage }]}>
      {/* Desktop Left Docked Sidebar */}
      {!isCompact && sidebarOpen && (
        <View
          style={[
            styles.sidebar,
            { backgroundColor: palette.bgSurface, borderRightColor: palette.border },
          ]}>
          {renderSearchBox()}
          {renderPanelContent()}
        </View>
      )}

      {/* Main Map Canvas (Full screen on mobile/tablet, right column on desktop) */}
      <View
        style={[
          styles.mapContainer,
          { backgroundColor: themeMode === 'dark' ? '#131820' : '#E1F0F8' },
        ]}>
        <div
          ref={containerRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
          }}
        />

        {/* Top Map Overlay: Mobile Search + Breadcrumb + Single-line Scrollable Google Maps Filter Chips */}
        <View
          pointerEvents="box-none"
          style={[styles.mapTopOverlay, isCompact && styles.mapTopOverlayMobile]}>
          {isCompact && renderSearchBox()}

          {/* Breadcrumb (always shown on desktop, shown when drilled-in on compact mobile) */}
          {(!isCompact || activeLevel !== 'kabupaten') && (
            <View
              style={[
                styles.breadcrumbBar,
                { backgroundColor: palette.chipIdleBg, borderColor: palette.border },
              ]}>
              {!isCompact && (
                <>
                  <Text style={[styles.crumbMuted, { color: palette.textMuted }]}>
                    Maluku Utara
                  </Text>
                  <Text style={[styles.crumbSlash, { color: palette.textMuted }]}>/</Text>
                </>
              )}
              <Pressable
                onPress={() => {
                  resetToKabupaten();
                  openKabupatenPopup();
                }}
                style={[
                  styles.crumbPill,
                  { backgroundColor: `${palette.accent}24`, borderColor: palette.borderAccent },
                ]}>
                <Text style={[styles.crumbPillText, { color: palette.accentBright }]}>
                  Kab. Pulau Taliabu
                </Text>
              </Pressable>

              {selectedKec && (
                <>
                  <Text style={[styles.crumbSlash, { color: palette.textMuted }]}>/</Text>
                  <Pressable
                    onPress={() => zoomToKecamatan(selectedKec)}
                    style={[
                      styles.crumbPill,
                      { backgroundColor: `${palette.accent}24`, borderColor: palette.borderAccent },
                    ]}>
                    <Text style={[styles.crumbPillText, { color: palette.accentBright }]}>
                      Kec. {selectedKec.nama}
                    </Text>
                  </Pressable>
                </>
              )}

              {selectedDesa && (
                <>
                  <Text style={[styles.crumbSlash, { color: palette.textMuted }]}>/</Text>
                  <View
                    style={[
                      styles.crumbPill,
                      { backgroundColor: `${palette.accent}24`, borderColor: palette.borderAccent },
                    ]}>
                    <Text style={[styles.crumbPillText, { color: palette.accentBright }]}>
                      {selectedDesa.nama}
                    </Text>
                  </View>
                </>
              )}

              {activeLevel !== 'kabupaten' && (
                <Pressable
                  onPress={resetToKabupaten}
                  style={[styles.resetPill, { backgroundColor: palette.accent }]}>
                  <Ionicons name="refresh" size={11} color={palette.accentTextOn} />
                  <Text style={[styles.resetPillText, { color: palette.accentTextOn }]}>Reset</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Google Maps-style Horizontal Scrollable Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillsScroll}>
            <FilterPill
              active={filters.pemerintahan}
              activeBg="#6D28D9"
              icon="business"
              label="Pemerintahan"
              onPress={() => toggleFilter('pemerintahan')}
            />
            <FilterPill
              active={filters.kesehatan}
              activeBg="#DC2626"
              icon="medkit"
              label="RS & Puskesmas"
              onPress={() => toggleFilter('kesehatan')}
            />
            <FilterPill
              active={filters.tempatPenting}
              activeBg="#0284C7"
              icon="location"
              label="Tempat Penting"
              onPress={() => toggleFilter('tempatPenting')}
            />
            <FilterPill
              active={filters.dataran}
              activeBg="#0F766E"
              icon="layers"
              label="Dataran Tinggi & Rendah"
              onPress={() => toggleFilter('dataran')}
            />
            <FilterPill
              active={filters.gunungBukit}
              activeBg="#B45309"
              icon="triangle"
              label="Gunung & Bukit"
              onPress={() => toggleFilter('gunungBukit')}
            />
          </ScrollView>
        </View>

        {/* Bottom-Left Status Pill (Desktop & Tablet only so mobile stays clean) */}
        {!isCompact && (
          <View
            pointerEvents="none"
            style={[
              styles.statusPill,
              { backgroundColor: palette.chipIdleBg, borderColor: palette.border },
            ]}>
            <Text style={[styles.statusText, { color: palette.textSecondary }]}>
              Pusat: {mapStats.lat.toFixed(4)}°, {mapStats.lon.toFixed(4)}° · Zoom{' '}
              {mapStats.zoom.toFixed(1)} · Mode {is3D ? '3D' : '2D'} · RBI 1:50.000
            </Text>
          </View>
        )}

        {/* Bottom-Right Map Quick Controls (positioned neatly above mobile bottom sheet) */}
        <View
          style={[
            styles.bottomRightControls,
            isCompact && { bottom: mobileSheetOpen ? '54%' : 84 },
          ]}>
          <View
            style={[
              styles.miniModeToggle,
              { backgroundColor: palette.chipIdleBg, borderColor: palette.border },
            ]}>
            <Pressable
              onPress={() => setIs3D(false)}
              style={[styles.miniModeBtn, !is3D && { backgroundColor: palette.accent }]}>
              <Text
                style={[
                  styles.miniModeText,
                  { color: !is3D ? palette.accentTextOn : palette.textMuted },
                ]}>
                2D
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setIs3D(true)}
              style={[styles.miniModeBtn, is3D && { backgroundColor: palette.accent }]}>
              <Text
                style={[
                  styles.miniModeText,
                  { color: is3D ? palette.accentTextOn : palette.textMuted },
                ]}>
                3D
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.zoomStack,
              { backgroundColor: palette.chipIdleBg, borderColor: palette.border },
            ]}>
            <Pressable
              onPress={() => mapRef.current?.zoomIn({ duration: 300 })}
              style={styles.zoomBtn}>
              <Text style={[styles.zoomBtnText, { color: palette.textPrimary }]}>+</Text>
            </Pressable>
            <View style={[styles.zoomDivider, { backgroundColor: palette.border }]} />
            <Pressable
              onPress={() => mapRef.current?.zoomOut({ duration: 300 })}
              style={styles.zoomBtn}>
              <Text style={[styles.zoomBtnText, { color: palette.textPrimary }]}>−</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={resetToKabupaten}
            style={[
              styles.fitBtn,
              { backgroundColor: palette.chipIdleBg, borderColor: palette.border },
            ]}>
            <Text style={[styles.fitBtnText, { color: palette.textSecondary }]}>Fit</Text>
          </Pressable>
        </View>

        {/* Google Maps-style Mobile Bottom Sheet */}
        {isCompact && (
          <View
            style={[
              styles.mobileSheet,
              mobileSheetOpen ? styles.mobileSheetExpanded : styles.mobileSheetCollapsed,
              {
                backgroundColor: palette.bgSurface,
                borderTopColor: palette.border,
              },
            ]}>
            <Pressable
              onPress={() => setMobileSheetOpen((v) => !v)}
              style={styles.mobileSheetHeader}>
              <View style={[styles.sheetHandle, { backgroundColor: palette.textMuted }]} />
              <View style={styles.mobileSheetSummaryRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.mobileSheetTitle, { color: palette.textPrimary }]}>
                    {activeRegionName}
                  </Text>
                  <Text style={[styles.mobileSheetSub, { color: palette.textMuted }]}>
                    {fmtInt(activePopulation)} jiwa · {formatAreaValue(activeAreaKm2, unit)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.mobileSheetBadge,
                    { backgroundColor: `${palette.accent}22`, borderColor: palette.borderAccent },
                  ]}>
                  <Text style={[styles.mobileSheetBadgeText, { color: palette.accentBright }]}>
                    {mobileSheetOpen ? 'Tutup ▼' : 'Jelajahi ▲'}
                  </Text>
                </View>
              </View>
            </Pressable>

            {mobileSheetOpen && <View style={styles.mobileSheetBody}>{renderPanelContent()}</View>}
          </View>
        )}

        {loadingMap && (
          <View
            style={[
              styles.loadingOverlay,
              { backgroundColor: palette.bgCard, borderColor: palette.borderAccent },
            ]}>
            <Text style={[styles.loadingText, { color: palette.accentBright }]}>
              Memuat data geospasial RBI-50K...
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

function FilterPill({
  active,
  activeBg,
  icon,
  label,
  onPress,
}: {
  active: boolean;
  activeBg: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  const { palette } = useGeo();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.filterPill,
        active
          ? { backgroundColor: activeBg, borderColor: activeBg }
          : { backgroundColor: palette.chipIdleBg, borderColor: palette.border },
      ]}>
      <Ionicons name={icon} size={12} color={active ? '#FFFFFF' : palette.textMuted} />
      <Text style={[styles.filterPillText, !active && { color: palette.textSecondary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function LayerSwitch({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: () => void;
}) {
  const { palette } = useGeo();
  return (
    <View
      style={[
        styles.switchRow,
        { backgroundColor: palette.bgElevated, borderColor: palette.border },
      ]}>
      <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#334155', true: '#0D9488' }}
        thumbColor={value ? '#2DD4BF' : '#94A3B8'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  layoutRow: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#070D17',
    height: '100%',
    minHeight: 0,
  },
  sidebar: {
    width: 305,
    backgroundColor: '#0B1320',
    borderRightWidth: 1,
    borderRightColor: 'rgba(56, 189, 248, 0.14)',
    padding: 12,
    gap: 10,
    zIndex: 30,
  },
  sidebarSearchWrap: {
    position: 'relative',
    zIndex: 40,
  },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111C2D',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  searchCardMobile: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)',
  },
  searchActionBtn: {
    paddingLeft: 6,
    paddingVertical: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#F8FAFC',
    outlineStyle: 'none' as any,
  },
  searchDropdown: {
    position: 'absolute',
    top: 42,
    left: 0,
    right: 0,
    backgroundColor: '#0F1826',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.28)',
    overflow: 'hidden',
    boxShadow: '0 16px 36px rgba(0, 0, 0, 0.65)',
    zIndex: 50,
  },
  searchItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.1)',
  },
  searchItemTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  searchItemSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  sidebarTabs: {
    flexDirection: 'row',
    backgroundColor: '#111C2D',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
  },
  sidebarTabBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 8,
  },
  sidebarTabActive: {
    backgroundColor: '#1B2A41',
  },
  sidebarTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  sidebarTabTextActive: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  sidebarScroll: {
    flex: 1,
  },
  sidebarScrollInner: {
    gap: 10,
    paddingBottom: 12,
  },
  activeRegionCard: {
    backgroundColor: '#111C2D',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.25)',
    gap: 6,
  },
  activeRegionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeRegionEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#2DD4BF',
  },
  activeRegionBadge: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
  },
  activeRegionName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  activeStatRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  activeStatBox: {
    flex: 1,
    backgroundColor: '#0B1320',
    borderRadius: 9,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.12)',
  },
  activeStatLabel: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
  },
  activeStatPop: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FBBF24',
    marginTop: 2,
  },
  activeStatArea: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2DD4BF',
    marginTop: 2,
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  listHeaderTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#94A3B8',
  },
  listHeaderHint: {
    fontSize: 10.5,
    color: '#64748B',
  },
  listHeaderAction: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  regionList: {
    gap: 7,
  },
  regionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#111C2D',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
  },
  regionRowActive: {
    borderColor: '#2DD4BF',
    backgroundColor: '#13273A',
  },
  regionRowTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  regionRowSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  regionRowRight: {
    alignItems: 'flex-end',
  },
  regionRowArea: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  regionRowPop: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FBBF24',
    marginTop: 2,
  },
  layerSectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#94A3B8',
  },
  basemapGroup: {
    gap: 6,
  },
  basemapBtn: {
    backgroundColor: '#111C2D',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
  },
  basemapBtnActive: {
    backgroundColor: 'rgba(20, 184, 166, 0.15)',
    borderColor: '#14B8A6',
  },
  basemapBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  basemapBtnTextActive: {
    color: '#2DD4BF',
    fontWeight: '700',
  },
  exagRow: {
    flexDirection: 'row',
    gap: 6,
  },
  exagBtn: {
    flex: 1,
    backgroundColor: '#111C2D',
    borderRadius: 9,
    paddingVertical: 7,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
  },
  exagBtnActive: {
    backgroundColor: '#14B8A6',
    borderColor: '#2DD4BF',
  },
  exagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  exagTextActive: {
    color: '#042F2E',
  },
  switchList: {
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111C2D',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.12)',
  },
  switchLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#08111D',
    overflow: 'hidden',
  },
  mapTopOverlay: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    zIndex: 20,
    gap: 8,
    alignItems: 'flex-start',
  },
  mapTopOverlayMobile: {
    top: 10,
    left: 10,
    right: 10,
    alignItems: 'stretch',
    gap: 7,
  },
  filterPillsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingRight: 16,
  },
  mobileSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    zIndex: 30,
    boxShadow: '0 -10px 30px rgba(0, 0, 0, 0.35)',
  },
  mobileSheetCollapsed: {
    height: 70,
  },
  mobileSheetExpanded: {
    height: '52%',
  },
  mobileSheetHeader: {
    paddingHorizontal: 14,
    paddingTop: 7,
    paddingBottom: 10,
    gap: 6,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    opacity: 0.45,
  },
  mobileSheetSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mobileSheetTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  mobileSheetSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  mobileSheetBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  mobileSheetBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  mobileSheetBody: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 10,
    gap: 8,
    minHeight: 0,
  },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: 'rgba(11, 19, 32, 0.92)',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  crumbMuted: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  crumbSlash: {
    fontSize: 12,
    color: '#475569',
  },
  crumbPill: {
    backgroundColor: 'rgba(20, 184, 166, 0.18)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
  },
  crumbPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#14B8A6',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 4,
  },
  resetPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#042F2E',
  },
  filterPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statusPill: {
    position: 'absolute',
    bottom: 42,
    left: 12,
    backgroundColor: 'rgba(11, 19, 32, 0.9)',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    zIndex: 20,
  },
  statusText: {
    fontSize: 11,
    color: '#94A3B8',
    fontFamily: 'monospace',
  },
  bottomRightControls: {
    position: 'absolute',
    bottom: 26,
    right: 14,
    alignItems: 'flex-end',
    gap: 8,
    zIndex: 20,
  },
  miniModeToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(11, 19, 32, 0.94)',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    gap: 2,
  },
  miniModeBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  miniModeBtnActive: {
    backgroundColor: '#14B8A6',
  },
  miniModeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#94A3B8',
  },
  miniModeTextActive: {
    color: '#042F2E',
  },
  zoomStack: {
    backgroundColor: 'rgba(11, 19, 32, 0.94)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    overflow: 'hidden',
    width: 36,
  },
  zoomBtn: {
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBtnText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  zoomDivider: {
    height: 1,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
  fitBtn: {
    width: 36,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(11, 19, 32, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fitBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  loadingOverlay: {
    position: 'absolute',
    top: '50%',
    alignSelf: 'center',
    backgroundColor: 'rgba(11, 19, 32, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    zIndex: 35,
  },
  loadingText: {
    color: '#2DD4BF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
