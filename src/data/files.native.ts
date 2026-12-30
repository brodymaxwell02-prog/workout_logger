import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Share } from 'react-native';

export const saveFile = async (name: string, text: string): Promise<boolean> => {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  try {
    const { action } = await Share.share({ url: file.uri });
    return action !== Share.dismissedAction;
  } finally {
    // The copy holds everything the person logged, so it does not stay behind.
    file.delete();
  }
};

/** How long the Files window takes to slide away, with some to spare. iPhones open no other panel until it is gone. */
const FILES_CLOSES = 1000;

export const pickFile = async (): Promise<string | null> => {
  const picked = await getDocumentAsync({ type: 'application/json' });
  const asset = picked.assets?.[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  const closed = new Promise((r) => setTimeout(r, FILES_CLOSES));
  try {
    return await file.text();
  } catch {
    return '';
  } finally {
    file.delete();
    await closed;
  }
};
