import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

export const saveFile = async (name: string, text: string): Promise<boolean> => {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  try {
    await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
  } finally {
    // The copy holds everything the person logged, so it does not stay behind.
    file.delete();
  }
  return true;
};

export const pickFile = async (): Promise<string | null> => {
  const picked = await getDocumentAsync({ type: 'application/json' });
  const asset = picked.assets?.[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  try {
    return await file.text();
  } catch {
    return '';
  } finally {
    file.delete();
  }
};
