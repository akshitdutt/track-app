import { FlashList } from '@shopify/flash-list';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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

    const day = (time: number) =>
    new Date(time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const title = current
    ? new Date(`${current}-15`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : 'No data yet';

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.row}>
        <Text style={s.heading}>Track</Text>
        <Button title="Sync" onPress={sync} />
      </View>
      <Text style={s.muted}>{status}</Text>
      <TextInput value={server} onChangeText={setServer} autoCapitalize="none" accessibilityLabel="Server address" style={s.server} />

      <View style={s.card}>
        <View style={s.row}>
          <Button color="#fff" title="‹ Older" disabled={index >= months.length - 1} onPress={() => setMonth(months[index + 1])} />
          <Text style={s.white}>{title}</Text>
          <Button color="#fff" title="Newer ›" disabled={index <= 0} onPress={() => setMonth(months[index - 1])} />
        </View>
        <View style={s.row}>
          <View>
            <Text style={s.white}>Spent</Text>
            <Text style={s.total}>{rupees(spend)}</Text>
          </View>
          <View>
            <Text style={s.white}>Earned</Text>
            <Text style={s.total}>{rupees(income)}</Text>
          </View>
        </View>
      </View>

      <TextInput value={search} onChangeText={setSearch} placeholder="Search merchant (all months)" placeholderTextColor="#777" style={s.search} />

      <FlashList
        data={shown}
        refreshing={status === 'Syncing...'}
        onRefresh={sync}
        keyExtractor={(t) => t.id}
        ListEmptyComponent={<Text style={s.muted}>No transactions. Tap Sync or change your search.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.item} onPress={() => setSelected(raw.find((t) => t.id === item.id))}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={s.name} numberOfLines={1}>{item.merchant}</Text>
              <Text style={s.muted}>{day(item.time)}{item.ownTransfer ? ' · Own transfer' : ''}</Text>
            </View>
            <Text style={[s.name, !item.isDebit && !item.ownTransfer && { color: '#137333' }]}>
              {item.isDebit ? '−' : '+'}{rupees(item.paise)}
            </Text>
          </Pressable>
        )}
      />
      <Details txn={selected} onClose={() => setSelected(undefined)} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, backgroundColor: '#fff' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 30, fontWeight: '700', color: '#111' },
  muted: { fontSize: 13, color: '#666' },
  server: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 8, marginTop: 6, color: '#444' },
  card: { backgroundColor: '#14213d', borderRadius: 16, padding: 16, marginVertical: 12, gap: 12 },
  white: { color: '#fff', fontSize: 14 },
  total: { color: '#fff', fontSize: 21, fontWeight: '700' },
  search: { backgroundColor: '#f1f3f4', borderRadius: 10, padding: 12, color: '#000' },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#eee' },
  name: { fontSize: 16, color: '#111' },
});
