import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import TaliabuMap from '@/components/TaliabuMap';

export default function MapScreen() {
  const { kec } = useLocalSearchParams<{ kec?: string }>();

  return (
    <View style={styles.container}>
      <TaliabuMap initialKecId={typeof kec === 'string' ? kec : undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});
