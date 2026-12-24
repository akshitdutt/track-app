import { useEffect, useRef, useState } from 'react';
import { Button, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchEverything } from '../api';
import { load, save } from '../storage';

export default function Home() {
  const [server, setServer] = useState('http://192.168.1.9:4010');
    const [status, setStatus] = useState('Not synced yet');
  const busy = useRef(false);

  useEffect(() => {
    load()
      .then((data) => {
        if (data) {
          setStatus(`Saved: ${data.transactions.length} transactions, synced ${new Date(data.syncedAt).toLocaleString('en-IN')}`);
        }
      })
      .catch(() => setStatus('Could not read saved data'));
  }, []);

  async function sync() {
    if (busy.current) return; // stops two syncs running together
    busy.current = true;
    setStatus('Syncing...');
    try {
      const { transactions } = await fetchEverything(server.trim());
      await save({ transactions, syncedAt: new Date().toISOString() });
      setStatus(`Loaded ${transactions.length} transactions`);
    } catch (error: any) {
      setStatus(`Sync failed (${error.message}). Your saved data is safe.`);
    } finally {
      busy.current = false;
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, padding: 20, backgroundColor: '#fff' }}>
      <TextInput
        value={server}
        onChangeText={setServer}
        autoCapitalize="none"
        style={{ borderWidth: 1, padding: 12, color: '#000' }}
      />
      <Button title="Sync" onPress={sync} />
      <Text style={{ color: '#000', fontSize: 18 }}>{status}</Text>
    </SafeAreaView>
  );
}