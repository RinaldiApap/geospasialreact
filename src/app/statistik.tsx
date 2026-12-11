import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatAreaValue, useGeo, type AreaUnit } from '@/context/GeoContext';
import { TALIABU_STATS } from '@/data/taliabuStats';

type SortKey = 'luas' | 'penduduk' | 'kepadatan';

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('id-ID');
}

function fmtDec(n: number, d = 1): string {
  return n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export default function StatistikScreen() {
  const { unit, setUnit, palette } = useGeo();
  const [sortBy, setSortBy] = useState<SortKey>('luas');

  const { kabupaten, kecamatan, penutupLahan, zonaElevasi, infrastruktur, sumber } = TALIABU_STATS;

  const sortedKecamatan = useMemo(() => {
    const list = [...kecamatan];
    if (sortBy === 'luas') return list.sort((a, b) => b.luas_rbi_km2 - a.luas_rbi_km2);
    if (sortBy === 'penduduk') return list.sort((a, b) => b.penduduk - a.penduduk);
    return list.sort((a, b) => b.kepadatan - a.kepadatan);
  }, [kecamatan, sortBy]);

  const maxKecArea = useMemo(
    () => Math.max(...kecamatan.map((k) => k.luas_rbi_km2)),
    [kecamatan]
  );

  const openKecOnMap = (kecId: string) => {
    router.push({ pathname: '/', params: { kec: kecId } });
  };

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: palette.bgPage }]}
      contentContainerStyle={[
        styles.content,
        Platform.OS === 'web' ? styles.webPadding : styles.nativePadding,
      ]}>
      <View style={styles.inner}>
        {/* Header & Unit Switcher */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1, minWidth: 260 }}>
            <Text style={[styles.eyebrow, { color: palette.accentBright }]}>
              STATISTIK & DATA SATUAN · RBI-50K
            </Text>
            <Text style={[styles.pageTitle, { color: palette.textPrimary }]}>
              Statistik Wilayah Kabupaten Pulau Taliabu
            </Text>
            <Text style={[styles.pageSubtitle, { color: palette.textSecondary }]}>
              Rekapitulasi luas wilayah proyeksi UTM Zona 51S (EPSG:32751), kependudukan BPS,
              zona ketinggian topografi, penutup lahan, dan jaringan infrastruktur.
            </Text>
          </View>

          <View
            style={[
              styles.unitBox,
              { backgroundColor: palette.bgCard, borderColor: palette.border },
            ]}>
            <Text style={[styles.unitLabel, { color: palette.textMuted }]}>
              Satuan Luas Aktif:
            </Text>
            <View style={styles.unitPills}>
              {(
                [
                  ['km2', 'km²'],
                  ['ha', 'Hektar (ha)'],
                  ['m2', 'm²'],
                ] as [AreaUnit, string][]
              ).map(([u, label]) => (
                <Pressable
                  key={u}
                  onPress={() => setUnit(u)}
                  style={[
                    styles.unitBtn,
                    { backgroundColor: unit === u ? palette.accent : palette.bgElevated },
                  ]}>
                  <Text
                    style={[
                      styles.unitBtnText,
                      { color: unit === u ? palette.accentTextOn : palette.textSecondary },
                    ]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* Top KPI Grid */}
        <View style={styles.kpiGrid}>
          <KpiCard
            icon="resize-outline"
            accent={palette.accentBright}
            label="Total Luas Wilayah (RBI-50K)"
            value={formatAreaValue(kabupaten.luasRbiKm2, unit)}
            valueColor={palette.accentBright}
            hint={`Luas tercatat BPS: ${formatAreaValue(kabupaten.luasBpsKm2, unit)}`}
          />
          <KpiCard
            icon="people-outline"
            accent={palette.popAccent}
            label="Jumlah Penduduk"
            value={`${fmtInt(kabupaten.penduduk)} jiwa`}
            valueColor={palette.popAccent}
            hint={`Kepadatan rata-rata ${fmtDec(kabupaten.kepadatan, 1)} jiwa/km²`}
          />
          <KpiCard
            icon="map-outline"
            accent="#0284C7"
            label="Cakupan Administrasi"
            value={`${kabupaten.jumlahKecamatan} Kec · ${kabupaten.jumlahDesa} Desa`}
            valueColor={palette.textPrimary}
            hint={`Ibu Kota: ${kabupaten.ibukota} · ${infrastruktur.jumlahPulau} Pulau`}
          />
          <KpiCard
            icon="trending-up-outline"
            accent="#D97706"
            label="Rentang Elevasi Topografi"
            value={`${fmtDec(kabupaten.elevasiMinM, 1)} – ${fmtDec(kabupaten.elevasiMaxM, 1)} m`}
            valueColor="#D97706"
            hint={`Rata-rata ${fmtDec(kabupaten.elevasiRataM, 0)} m dpl · ${infrastruktur.jumlahGunung} Gunung`}
          />
        </View>

        {/* Kecamatan Breakdown */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgCard, borderColor: palette.border },
          ]}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                Luas Wilayah & Penduduk per Kecamatan
              </Text>
              <Text style={[styles.cardSub, { color: palette.textMuted }]}>
                Klik &quot;Lihat di Peta&quot; untuk zoom otomatis ke batas kecamatan pada peta 2D/3D
              </Text>
            </View>

            <View style={styles.sortRow}>
              <Text style={[styles.sortLabel, { color: palette.textMuted }]}>Urutkan:</Text>
              {(
                [
                  ['luas', 'Luas'],
                  ['penduduk', 'Penduduk'],
                  ['kepadatan', 'Kepadatan'],
                ] as const
              ).map(([k, lbl]) => (
                <Pressable
                  key={k}
                  onPress={() => setSortBy(k)}
                  style={[
                    styles.sortBtn,
                    { backgroundColor: sortBy === k ? palette.accent : palette.bgElevated },
                  ]}>
                  <Text
                    style={[
                      styles.sortText,
                      { color: sortBy === k ? palette.accentTextOn : palette.textSecondary },
                      sortBy === k && { fontWeight: '700' },
                    ]}>
                    {lbl}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.listGap}>
            {sortedKecamatan.map((k) => {
              const barWidthPct = Math.max(4, Math.round((k.luas_rbi_km2 / maxKecArea) * 100));
              return (
                <View
                  key={k.id}
                  style={[
                    styles.kecRow,
                    { backgroundColor: palette.bgSurface, borderColor: palette.border },
                  ]}>
                  <View style={styles.kecTop}>
                    <View style={styles.kecTitleWrap}>
                      <View style={[styles.dot, { backgroundColor: palette.accentBright }]} />
                      <View>
                        <Text style={[styles.kecName, { color: palette.textPrimary }]}>
                          Kecamatan {k.nama}
                        </Text>
                        <Text style={[styles.kecMeta, { color: palette.textMuted }]}>
                          Ibu Kota: {k.ibukota} · {k.jumlah_desa} Desa · {k.puskesmas}
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      onPress={() => openKecOnMap(k.id)}
                      style={[styles.jumpBtn, { backgroundColor: palette.accent }]}>
                      <Ionicons name="navigate-outline" size={14} color={palette.accentTextOn} />
                      <Text style={[styles.jumpBtnText, { color: palette.accentTextOn }]}>
                        Lihat di Peta
                      </Text>
                    </Pressable>
                  </View>

                  <View style={[styles.barTrack, { backgroundColor: palette.bgElevated }]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${barWidthPct}%` as any, backgroundColor: palette.accent },
                      ]}
                    />
                  </View>

                  <View style={styles.kecMetrics}>
                    <MetricPill
                      label="Luas RBI"
                      value={`${formatAreaValue(k.luas_rbi_km2, unit)} (${fmtDec(k.persen_luas, 1)}%)`}
                      accent={palette.accentBright}
                    />
                    <MetricPill label="Luas BPS" value={formatAreaValue(k.luas_bps_km2, unit)} />
                    <MetricPill
                      label="Penduduk"
                      value={`${fmtInt(k.penduduk)} jiwa`}
                      accent={palette.popAccent}
                    />
                    <MetricPill label="Kepadatan" value={`${fmtDec(k.kepadatan, 1)}/km²`} />
                    <MetricPill
                      label="Elevasi"
                      value={`${fmtDec(k.elevasi_min, 0)}–${fmtDec(k.elevasi_max, 0)} m`}
                    />
                    <MetricPill
                      label="Jalan / Sungai"
                      value={`${fmtDec(k.jalan_km, 1)} / ${fmtDec(k.sungai_km, 1)} km`}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Two-column grid: Zona Elevasi + Infrastruktur */}
        <View style={styles.twoCol}>
          <View
            style={[
              styles.card,
              styles.colCard,
              { backgroundColor: palette.bgCard, borderColor: palette.border },
            ]}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
              Data Satuan Zona Ketinggian (Topografi)
            </Text>
            <Text style={[styles.cardSub, { color: palette.textMuted }]}>
              Klasifikasi dataran rendah hingga pegunungan dari model elevasi RBI-50K
            </Text>
            <View style={{ gap: 11, marginTop: 14 }}>
              {zonaElevasi.map((z) => (
                <View key={z.id} style={styles.statLine}>
                  <View style={styles.statLineTop}>
                    <View style={styles.statLabelRow}>
                      <View style={[styles.swatch, { backgroundColor: z.color }]} />
                      <Text style={[styles.statName, { color: palette.textPrimary }]}>
                        {z.label}
                      </Text>
                    </View>
                    <Text style={[styles.statVal, { color: palette.accentBright }]}>
                      {formatAreaValue(z.areaKm2, unit)} · {fmtDec(z.percent, 1)}%
                    </Text>
                  </View>
                  <View style={[styles.barTrackSmall, { backgroundColor: palette.bgElevated }]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.max(3, z.percent)}%` as any, backgroundColor: z.color },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View
            style={[
              styles.card,
              styles.colCard,
              { backgroundColor: palette.bgCard, borderColor: palette.border },
            ]}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
              Data Satuan Infrastruktur & Geografi
            </Text>
            <Text style={[styles.cardSub, { color: palette.textMuted }]}>
              Rekapitulasi panjang jaringan & jumlah objek penting pada GDB RBI-50K
            </Text>

            <View style={styles.infraGrid}>
              <InfraBox
                icon="car-outline"
                color={palette.popAccent}
                label="Panjang Jaringan Jalan"
                value={`${fmtDec(infrastruktur.totalJalanKm, 2)} km`}
                sub={infrastruktur.jalanPerKelas
                  .map((r) => `${r.kelas}: ${fmtDec(r.panjangKm, 1)} km`)
                  .join(' · ')}
              />
              <InfraBox
                icon="water-outline"
                color="#0284C7"
                label="Panjang Alur Sungai"
                value={`${fmtDec(infrastruktur.totalSungaiKm, 2)} km`}
                sub={`${fmtInt(infrastruktur.jumlahRuasSungai)} segmen sungai terdata`}
              />
              <InfraBox
                icon="home-outline"
                color="#E11D48"
                label="Luas Permukiman"
                value={`${fmtDec(infrastruktur.totalPermukimanHa, 1)} ha`}
                sub={`${fmtInt(infrastruktur.jumlahKlasterPermukiman)} klaster (${formatAreaValue(
                  infrastruktur.totalPermukimanHa / 100,
                  unit
                )})`}
              />
              <InfraBox
                icon="compass-outline"
                color={palette.accentBright}
                label="Danau, Pulau & Faskes"
                value={`${infrastruktur.jumlahDanau} Danau (${fmtDec(
                  infrastruktur.totalDanauHa,
                  1
                )} ha)`}
                sub={`${infrastruktur.jumlahPulau} Pulau · ${infrastruktur.jumlahRumahSakit} RSUD · ${infrastruktur.jumlahPuskesmas} Puskesmas · ${infrastruktur.jumlahDermaga} Dermaga`}
              />
            </View>
          </View>
        </View>

        {/* Penutup Lahan */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgCard, borderColor: palette.border },
          ]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Data Satuan Penutup Lahan (PENUTUPLAHAN_AR_50K)
          </Text>
          <Text style={[styles.cardSub, { color: palette.textMuted }]}>
            Distribusi luas 14 kelas tutupan lahan di Pulau Taliabu berdasarkan 1.114 poligon RBI-50K
          </Text>

          <View style={{ gap: 11, marginTop: 14 }}>
            {penutupLahan.map((lc) => (
              <View key={lc.label} style={styles.statLine}>
                <View style={styles.statLineTop}>
                  <View style={styles.statLabelRow}>
                    <View style={[styles.swatch, { backgroundColor: lc.color }]} />
                    <Text style={[styles.statName, { color: palette.textPrimary }]}>
                      {lc.label}
                    </Text>
                    <Text style={[styles.polyCount, { color: palette.textMuted }]}>
                      ({lc.polygonCount} poligon)
                    </Text>
                  </View>
                  <Text style={[styles.statVal, { color: palette.accentBright }]}>
                    {formatAreaValue(lc.areaKm2, unit)} · {fmtDec(lc.percent, 2)}%
                  </Text>
                </View>
                <View style={[styles.barTrackSmall, { backgroundColor: palette.bgElevated }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.max(1.5, Math.min(100, lc.percent))}%` as any,
                        backgroundColor: lc.color,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Footer */}
        <View
          style={[
            styles.footerCard,
            { backgroundColor: palette.bgSurface, borderColor: palette.border },
          ]}>
          <Text style={[styles.footerTitle, { color: palette.textSecondary }]}>
            Sumber Data & Metodologi Satuan
          </Text>
          {sumber.map((s) => (
            <Text key={s} style={[styles.footerItem, { color: palette.textMuted }]}>
              • {s}
            </Text>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

function KpiCard({
  icon,
  accent,
  label,
  value,
  valueColor,
  hint,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  label: string;
  value: string;
  valueColor: string;
  hint: string;
}) {
  const { palette } = useGeo();
  return (
    <View
      style={[
        styles.kpiCard,
        { backgroundColor: palette.bgCard, borderColor: palette.border },
      ]}>
      <View style={[styles.kpiIcon, { backgroundColor: `${accent}20` }]}>
        <Ionicons name={icon} size={18} color={accent} />
      </View>
      <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>{label}</Text>
      <Text style={[styles.kpiValue, { color: valueColor }]}>{value}</Text>
      <Text style={[styles.kpiHint, { color: palette.textMuted }]}>{hint}</Text>
    </View>
  );
}

function MetricPill({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  const { palette } = useGeo();
  return (
    <View
      style={[
        styles.metricPill,
        { backgroundColor: palette.bgElevated, borderColor: palette.border },
      ]}>
      <Text style={[styles.metricLabel, { color: palette.textMuted }]}>{label}: </Text>
      <Text style={[styles.metricValue, { color: accent ?? palette.textPrimary }]}>{value}</Text>
    </View>
  );
}

function InfraBox({
  icon,
  color,
  label,
  value,
  sub,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  value: string;
  sub: string;
}) {
  const { palette } = useGeo();
  return (
    <View
      style={[
        styles.infraBox,
        { backgroundColor: palette.bgSurface, borderColor: palette.border },
      ]}>
      <View style={styles.infraHead}>
        <Ionicons name={icon} size={15} color={color} />
        <Text style={[styles.infraLabel, { color: palette.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[styles.infraValue, { color }]}>{value}</Text>
      <Text style={[styles.infraSub, { color: palette.textMuted }]}>{sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 48,
  },
  webPadding: {
    paddingTop: 22,
  },
  nativePadding: {
    paddingTop: 18,
    paddingBottom: 100,
  },
  inner: {
    width: '100%',
    maxWidth: 1240,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pageTitle: {
    fontSize: 25,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 19,
    maxWidth: 680,
  },
  unitBox: {
    borderRadius: 13,
    padding: 10,
    borderWidth: 1,
    gap: 6,
  },
  unitLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  unitPills: {
    flexDirection: 'row',
    gap: 6,
  },
  unitBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  unitBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    minWidth: 230,
    borderRadius: 15,
    padding: 16,
    borderWidth: 1,
    gap: 5,
  },
  kpiIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  kpiHint: {
    fontSize: 11.5,
  },
  card: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sortLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sortBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  sortText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listGap: {
    gap: 10,
  },
  kecRow: {
    borderRadius: 13,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  kecTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  kecTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  kecName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  kecMeta: {
    fontSize: 11.5,
    marginTop: 1,
  },
  jumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  jumpBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  barTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barTrackSmall: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  kecMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricPill: {
    flexDirection: 'row',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  twoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  colCard: {
    flex: 1,
    minWidth: 320,
  },
  statLine: {
    gap: 5,
  },
  statLineTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  swatch: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
  statName: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  polyCount: {
    fontSize: 11,
  },
  statVal: {
    fontSize: 12,
    fontWeight: '700',
  },
  infraGrid: {
    marginTop: 12,
    gap: 10,
  },
  infraBox: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  infraHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infraLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  infraValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  infraSub: {
    fontSize: 11.5,
    lineHeight: 17,
  },
  footerCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  footerTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  footerItem: {
    fontSize: 11.5,
  },
});
