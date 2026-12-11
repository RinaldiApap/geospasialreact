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
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGeo, type AreaUnit } from '@/context/GeoContext';

export default function AppTabs() {
  const { palette } = useGeo();
  return (
    <Tabs style={[styles.shell, { backgroundColor: palette.bgPage }]}>
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="map-outline" activeIcon="map">
              Peta Interaktif
            </TabButton>
          </TabTrigger>
          <TabTrigger name="statistik" href="/statistik" asChild>
            <TabButton icon="stats-chart-outline" activeIcon="stats-chart">
              Statistik & Data Satuan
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
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        styles.tabBtn,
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
  const { unit, setUnit, is3D, setIs3D, sidebarOpen, toggleSidebar, themeMode, toggleThemeMode, palette } =
    useGeo();
  const pathname = usePathname();
  const isMapPage = pathname === '/' || pathname === '/index';

  return (
    <View
      {...props}
      style={[
        styles.headerBar,
        { backgroundColor: palette.bgSurface, borderBottomColor: palette.border },
      ]}>
      {/* Left: Brand + Primary Tabs */}
      <View style={styles.leftGroup}>
        <View style={styles.brandGroup}>
          <View style={[styles.brandBadge, { backgroundColor: palette.accent }]}>
            <Ionicons name="compass" size={17} color={palette.accentTextOn} />
          </View>
          <View>
            <View style={styles.brandTitleRow}>
              <Text style={[styles.brandTitle, { color: palette.textPrimary }]}>GeoTaliabu</Text>
              <View
                style={[
                  styles.rbiBadge,
                  {
                    backgroundColor:
                      themeMode === 'dark' ? 'rgba(20, 184, 166, 0.15)' : 'rgba(13, 148, 136, 0.1)',
                    borderColor: palette.borderAccent,
                  },
                ]}>
                <Text style={[styles.rbiBadgeText, { color: palette.accentBright }]}>RBI-50K</Text>
              </View>
            </View>
            <Text style={[styles.brandSub, { color: palette.textMuted }]}>
              Kabupaten Pulau Taliabu, Provinsi Maluku Utara
            </Text>
          </View>
        </View>

        <View style={styles.tabsRow}>{props.children}</View>
      </View>

      {/* Right: 2D/3D + Unit Selector + Theme Toggle + Panel Toggle */}
      <View style={styles.rightControls}>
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

        {/* Dark / Light Mode Toggle */}
        <Pressable
          onPress={toggleThemeMode}
          style={[
            styles.themeBtn,
            { backgroundColor: palette.bgElevated, borderColor: palette.border },
          ]}>
          <Ionicons
            name={themeMode === 'dark' ? 'moon' : 'sunny'}
            size={14}
            color={themeMode === 'dark' ? '#FBBF24' : '#D97706'}
          />
          <Text style={[styles.themeBtnText, { color: palette.textSecondary }]}>
            {themeMode === 'dark' ? 'Dark' : 'Light'}
          </Text>
        </Pressable>

        {isMapPage && (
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    zIndex: 40,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 14,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  brandTitle: {
    fontSize: 15,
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
    gap: 6,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  segmentedGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    gap: 2,
  },
  unitGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: 3,
    paddingLeft: 9,
    borderWidth: 1,
    gap: 3,
  },
  unitPrefix: {
    fontSize: 11.5,
    fontWeight: '600',
    marginRight: 3,
  },
  segBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  segText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
  },
  themeBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  panelToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
  },
  panelToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
