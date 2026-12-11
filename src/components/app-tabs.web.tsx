import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  type TabTriggerSlotProps,
  type TabListProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useGeo, type AreaUnit } from '@/context/GeoContext';

export default function AppTabs() {
  const { palette } = useGeo();
  return (
    <Tabs style={[styles.shell, { backgroundColor: palette.bgPage }]}>
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="map-outline" activeIcon="map">
              Peta
            </TabButton>
          </TabTrigger>
          <TabTrigger name="statistik" href="/statistik" asChild>
            <TabButton icon="stats-chart-outline" activeIcon="stats-chart">
              Statistik
            </TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
      <TabSlot style={styles.slot} />
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
  };

export function TabButton({ children, isFocused, icon, activeIcon, ...props }: TabButtonProps) {
  const { palette } = useGeo();
  const { width } = useWindowDimensions();
  const isCompact = width < 640;

  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        styles.tabBtn,
        isCompact && styles.tabBtnCompact,
        isFocused
          ? { backgroundColor: palette.accent, borderColor: palette.accentBright }
          : { backgroundColor: palette.bgElevated, borderColor: palette.border },
        pressed && styles.pressed,
      ]}>
      <Ionicons
        name={isFocused ? activeIcon : icon}
        size={14}
        color={isFocused ? palette.accentTextOn : palette.textSecondary}
      />
      <Text
        style={[
          styles.tabText,
          { color: isFocused ? palette.accentTextOn : palette.textSecondary },
          isFocused && { fontWeight: '700' },
        ]}>
        {children}
      </Text>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const {
    unit,
    setUnit,
    is3D,
    setIs3D,
    sidebarOpen,
    toggleSidebar,
    themeMode,
    setThemeMode,
    palette,
  } = useGeo();
  const pathname = usePathname();
  const isMapPage = pathname === '/' || pathname === '/index';
  const { width } = useWindowDimensions();
  const isMobile = width < 720;
  const isDesktop = width >= 960;

  return (
    <View
      {...props}
      style={[
        styles.headerBar,
        isMobile && styles.headerBarMobile,
        { backgroundColor: palette.bgSurface, borderBottomColor: palette.border },
      ]}>
      {/* Left: Brand + Primary Tabs */}
      <View style={[styles.leftGroup, isMobile && { gap: 8 }]}>
        <View style={styles.brandGroup}>
          <View style={[styles.brandBadge, { backgroundColor: palette.accent }]}>
            <Ionicons name="compass" size={16} color={palette.accentTextOn} />
          </View>
          <View>
            <View style={styles.brandTitleRow}>
              <Text style={[styles.brandTitle, { color: palette.textPrimary }]}>GeoTaliabu</Text>
              {!isMobile && (
                <View
                  style={[
                    styles.rbiBadge,
                    {
                      backgroundColor:
                        themeMode === 'dark'
                          ? 'rgba(20, 184, 166, 0.15)'
                          : 'rgba(13, 148, 136, 0.1)',
                      borderColor: palette.borderAccent,
                    },
                  ]}>
                  <Text style={[styles.rbiBadgeText, { color: palette.accentBright }]}>RBI-50K</Text>
                </View>
              )}
            </View>
            {isDesktop && (
              <Text style={[styles.brandSub, { color: palette.textMuted }]}>
                Kabupaten Pulau Taliabu, Provinsi Maluku Utara
              </Text>
            )}
          </View>
        </View>

        <View style={styles.tabsRow}>{props.children}</View>
      </View>

      {/* Right: 2D/3D + Unit (desktop) + Explicit Dark/Light + Panel Toggle (desktop) */}
      <View style={[styles.rightControls, isMobile && { gap: 5 }]}>
        {isMapPage && (
          <View
            style={[
              styles.segmentedGroup,
              { backgroundColor: palette.bgElevated, borderColor: palette.border },
            ]}>
            <Pressable
              onPress={() => setIs3D(false)}
              style={[styles.segBtn, !is3D && { backgroundColor: palette.accent }]}>
              <Text
                style={[
                  styles.segText,
                  { color: !is3D ? palette.accentTextOn : palette.textMuted },
                  !is3D && { fontWeight: '700' },
                ]}>
                2D
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setIs3D(true)}
              style={[styles.segBtn, is3D && { backgroundColor: palette.accent }]}>
              <Text
                style={[
                  styles.segText,
                  { color: is3D ? palette.accentTextOn : palette.textMuted },
                  is3D && { fontWeight: '700' },
                ]}>
                3D
              </Text>
            </Pressable>
          </View>
        )}

        {!isMobile && (
          <View
            style={[
              styles.unitGroup,
              { backgroundColor: palette.bgElevated, borderColor: palette.border },
            ]}>
            <Text style={[styles.unitPrefix, { color: palette.textMuted }]}>Satuan:</Text>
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
                style={[styles.segBtn, unit === val && { backgroundColor: palette.accent }]}>
                <Text
                  style={[
                    styles.segText,
                    { color: unit === val ? palette.accentTextOn : palette.textMuted },
                    unit === val && { fontWeight: '700' },
                  ]}>
                  {lbl}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Explicit Dark | Light segmented toggle */}
        <View
          style={[
            styles.segmentedGroup,
            { backgroundColor: palette.bgElevated, borderColor: palette.border },
          ]}>
          <Pressable
            onPress={() => setThemeMode('dark')}
            style={[
              styles.themeSegBtn,
              themeMode === 'dark' && { backgroundColor: '#1E293B' },
            ]}>
            <Ionicons
              name="moon"
              size={13}
              color={themeMode === 'dark' ? '#FBBF24' : palette.textMuted}
            />
            {!isMobile && (
              <Text
                style={[
                  styles.segText,
                  { color: themeMode === 'dark' ? '#F8FAFC' : palette.textMuted },
                  themeMode === 'dark' && { fontWeight: '700' },
                ]}>
                Dark
              </Text>
            )}
          </Pressable>
          <Pressable
            onPress={() => setThemeMode('light')}
            style={[
              styles.themeSegBtn,
              themeMode === 'light' && { backgroundColor: '#FEF3C7' },
            ]}>
            <Ionicons
              name="sunny"
              size={13}
              color={themeMode === 'light' ? '#D97706' : palette.textMuted}
            />
            {!isMobile && (
              <Text
                style={[
                  styles.segText,
                  { color: themeMode === 'light' ? '#92400E' : palette.textMuted },
                  themeMode === 'light' && { fontWeight: '700' },
                ]}>
                Light
              </Text>
            )}
          </Pressable>
        </View>

        {isMapPage && !isMobile && (
          <Pressable
            onPress={toggleSidebar}
            style={[
              styles.panelToggleBtn,
              { backgroundColor: palette.bgElevated, borderColor: palette.border },
            ]}>
            <Ionicons
              name={sidebarOpen ? 'chevron-back-outline' : 'menu-outline'}
              size={14}
              color={palette.textSecondary}
            />
            <Text style={[styles.panelToggleText, { color: palette.textSecondary }]}>
              {sidebarOpen ? 'Sembunyikan Panel' : 'Tampilkan Panel'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    flexDirection: 'column',
    height: '100%',
  },
  slot: {
    flex: 1,
    minHeight: 0,
  },
  headerBar: {
    width: '100%',
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 40,
  },
  headerBarMobile: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  rbiBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  rbiBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
  },
  tabBtnCompact: {
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  segmentedGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9,
    padding: 3,
    borderWidth: 1,
    gap: 2,
  },
  unitGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9,
    padding: 3,
    paddingLeft: 8,
    borderWidth: 1,
    gap: 2,
  },
  unitPrefix: {
    fontSize: 11,
    fontWeight: '600',
    marginRight: 2,
  },
  segBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  themeSegBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  segText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  panelToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  panelToggleText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
