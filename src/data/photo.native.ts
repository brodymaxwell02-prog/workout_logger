import { requireNativeModule } from 'expo';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { clearLeftovers } from './leftovers';
import { PhotoProblem } from './photo-problem';

const MAX = 720;

/** The app has to offer the camera itself. In a browser, the browser does. */
export const OFFERS_CAMERA = true;

const camera = requireNativeModule<{ isThere(): Promise<boolean> }>('CameraCheck');
const NO_CAMERA = 'The camera could not be opened. You can choose a photo instead.';

const take = async () => {
  if (!(await camera.isThere())) throw new PhotoProblem(NO_CAMERA);
  if (!(await requestCameraPermissionsAsync()).granted) throw new PhotoProblem('To take photos, allow the camera for MainLift in iPhone Settings.');
  try {
    return await launchCameraAsync({ mediaTypes: ['images'], exif: false });
  } catch {
    throw new PhotoProblem(NO_CAMERA);
  }
};

const pick = async (from: 'camera' | 'library'): Promise<string | null> => {
  const picked = from === 'camera' ? await take() : await launchImageLibraryAsync({ mediaTypes: ['images'], exif: false });
  const asset = picked.assets?.[0];
  if (!asset) return null;
  const scale = Math.min(1, MAX / Math.max(asset.width, asset.height));
  const work = ImageManipulator.manipulate(asset.uri).resize({ width: Math.round(asset.width * scale), height: Math.round(asset.height * scale) });
  const saved = await (await work.renderAsync()).saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG });
  if (!saved.base64) throw new Error('The photo could not be read');
  return `data:image/jpeg;base64,${saved.base64}`;
};

/** Takes or chooses a photo, and shrinks it. Saving it again leaves out what the phone hid in it, such as the location. */
export const pickPhoto = async (from: 'camera' | 'library'): Promise<string | null> => {
  try {
    return await pick(from);
  } finally {
    clearLeftovers();
  }
};
