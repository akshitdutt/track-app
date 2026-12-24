import { Button, Modal, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Txn } from './api';

export default function Details({ txn, onClose }: { txn?: Txn; onClose: () => void }) {
  return (
    <Modal visible={!!txn} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, padding: 16, backgroundColor: '#fff' }}>
        <Button title="Close" onPress={onClose} />
        <ScrollView>
          {Object.entries(txn ?? {}).map(([key, value]) => (
            <Text key={key} style={{ color: '#000', fontSize: 16, paddingVertical: 8 }}>
              {key}: {typeof value === 'object' ? JSON.stringify(value) : String(value)}
            </Text>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}