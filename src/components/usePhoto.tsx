import { useState } from 'react';
import { OFFERS_CAMERA, pickPhoto } from '@/data/photo';
import { PhotoProblem } from '@/data/photo-problem';
import { Menu } from './Sheet';

/** Lets the person take or choose a photo. Put `menu` on the screen, and call `pick` from a tap. */
export const usePhoto = (onPhoto: (photo: string) => void, onProblem: (text: string) => void) => {
  const [open, setOpen] = useState(false);
  const from = async (source: 'camera' | 'library') => {
    try {
      const photo = await pickPhoto(source);
      if (photo) onPhoto(photo);
    } catch (e) {
      onProblem(e instanceof PhotoProblem ? e.message : 'That photo could not be opened. Try another one.');
    }
  };
  if (!OFFERS_CAMERA) return { pick: () => void from('library'), menu: null };
  const menu = (
    <Menu
      open={open}
      title="Add a photo"
      onClose={() => setOpen(false)}
      items={[
        { title: 'Take a photo', onPress: () => void from('camera') },
        { title: 'Choose a photo', onPress: () => void from('library') },
      ]}
    />
  );
  return { pick: () => setOpen(true), menu };
};
