import Storage from 'expo-sqlite/kv-store';
import { Txn } from './api';

export type Saved = { transactions: Txn[]; syncedAt: string };

export async function save(data: Saved) {
  await Storage.setItem('track-data', JSON.stringify(data));
}

export async function load(): Promise<Saved | null> {
  const text = await Storage.getItem('track-data');
  return text ? JSON.parse(text) : null;
}