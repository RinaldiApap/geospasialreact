import { StyleSheet, Text, View } from 'react-native';

import { TALIABU_STATS } from '@/data/taliabuStats';

export default function TaliabuMapNativeFallback({ initialKecId }: { initialKecId?: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>GeoTaliabu WebGIS (Dark Mode · 2D / 3D)</Text>
      <Text style={styles.subtitle}>
        Peta interaktif WebGL MapLibre 2D/3D dioptimalkan untuk browser web (
        {TALIABU_STATS.kabupaten.nama} · {TALIABU_STATS.kabupaten.jumlahKecamatan} Kecamatan ·{' '}
        {TALIABU_STATS.kabupaten.jumlahDesa} Desa).
        {initialKecId ? ` Kecamatan dipilih: ${initialKecId}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#070D17',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2DD4BF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
  },
});
