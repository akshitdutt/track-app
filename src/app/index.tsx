import { FlashList } from '@shopify/flash-list';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchEverything, Txn } from '../api';
import Details from '../details';
import { normalize, rupees, totals } from '../money';
import { load, save } from '../storage';

const text = { color: '#000', fontSize: 16 };
const box = { borderWidth: 1, borderColor: '#999', padding: 10, color: '#000', marginBottom: 6 };

export default function Home() {
  const [server, setServer] = useState('http://192.168.1.9:4010');
  const [raw, setRaw] = useState<Txn[]>([]);
  const [status, setStatus] = useState('Not synced yet');
  const [month, setMonth] = useState('');
  const [search, setSearch] = useState('');
  const busy = useRef(false);
  const [selected, setSelected] = useState<Txn>();

  useEffect(() => {
    load()
      .then((data) => {
        if (!data) return;
        setRaw(data.transactions);
        setStatus(`Last synced ${new Date(data.syncedAt).toLocaleString('en-IN')}`);
      })
      .catch(() => setStatus('Could not read saved data'));
  }, []);

  async function sync() {
    if (busy.current) return;
    busy.current = true;
    setStatus('Syncing...');
    try {
      const { transactions } = await fetchEverything(server.trim());
      const syncedAt = new Date().toISOString();
      await save({ transactions, syncedAt });
      setRaw(transactions);
      setStatus(`Last synced ${new Date(syncedAt).toLocaleString('en-IN')}`);
    } catch (error: any) {
      setStatus(`Sync failed (${error.message}). Showing saved data.`);
    } finally {
      busy.current = false;
    }
  }

  const items = useMemo(() => raw.map(normalize).sort((a, b) => b.time - a.time), [raw]);
  const months = useMemo(() => [...new Set(items.map((t) => t.month))], [items]);
  const current = months.includes(month) ? month : months[0];
  const index = months.indexOf(current);
  const inMonth = items.filter((t) => t.month === current);
  const { spend, income } = totals(inMonth);
  const query = search.trim().toLowerCase();
  const shown = query ? items.filter((t) => t.merchant.toLowerCase().includes(query)) : inMonth;

  return (
    <SafeAreaView style={{ flex: 1, padding: 16, backgroundColor: '#fff' }}>
      <TextInput value={server} onChangeText={setServer} autoCapitalize="none" style={box} />
      <Button title="Sync" onPress={sync} />
      <Text style={text}>{status}</Text>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button title="Older" disabled={index >= months.length - 1} onPress={() => setMonth(months[index + 1])} />
        <Text style={text}>{current ?? 'No data'}</Text>
        <Button title="Newer" disabled={index <= 0} onPress={() => setMonth(months[index - 1])} />
      </View>
      <Text style={text}>Spent: {rupees(spend)}</Text>
      <Text style={text}>Earned: {rupees(income)}</Text>

      <TextInput value={search} onChangeText={setSearch} placeholder="Search merchant (all months)" placeholderTextColor="#777" style={box} />

      <FlashList
              refreshing={status === 'Syncing...'}
              onRefresh={sync}
        data={shown}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => (
                    <Pressable onPress={() => setSelected(raw.find((t) => t.id === item.id))} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: '#ddd' }}>
            <Text style={text}>{item.merchant}</Text>
            <Text style={text}>
              {item.isDebit ? '-' : '+'}{rupees(item.paise)}  {new Date(item.time).toLocaleDateString('en-IN')}
              {item.ownTransfer ? '  (own transfer)' : ''}
            </Text>
          </Pressable>
        )}
      />
            <Details txn={selected} onClose={() => setSelected(undefined)} />
    </SafeAreaView>
  );
}