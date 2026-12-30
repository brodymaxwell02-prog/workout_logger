import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

const MAX = 720;

export const pickPhoto = async (): Promise<string | null> => {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'], exif: false });
  const asset = picked.assets?.[0];
  if (!asset) return null;
  const scale = Math.min(1, MAX / Math.max(asset.width, asset.height));
  const work = ImageManipulator.manipulate(asset.uri).resize({ width: Math.round(asset.width * scale), height: Math.round(asset.height * scale) });
  const saved = await (await work.renderAsync()).saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG });
  if (!saved.base64) throw new Error('The photo could not be read');
  return `data:image/jpeg;base64,${saved.base64}`;
};
