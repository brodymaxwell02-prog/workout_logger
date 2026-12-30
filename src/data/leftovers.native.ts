import { Directory, File, Paths } from 'expo-file-system';

// Where the photo and file windows of the phone leave a copy of what was picked, and where photos are shrunk.
const FOLDERS = ['ImagePicker', 'ImageManipulator', 'DocumentPicker'];

/** Deletes copies the app has no more use for. Those of photos are the originals, with the place they were taken in them. */
export const clearLeftovers = () => {
  try {
    for (const name of FOLDERS) {
      const folder = new Directory(Paths.cache, name);
      if (folder.exists) for (const item of folder.list()) item.delete();
    }
    // A backup is still here when the phone closed the app while it was being shared.
    for (const item of Paths.cache.list()) if (item instanceof File && /^mainlift-.*\.json$/.test(item.name)) item.delete();
  } catch {
    // Next time the app starts, it tries again.
  }
};
