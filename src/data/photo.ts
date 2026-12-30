const MAX = 720;

/** The browser itself offers the camera and the library. */
export const OFFERS_CAMERA = false;

/** Shrinks a picture and saves it again. Saving it again leaves out everything the phone hid in it, such as the location. */
const shrink = async (file: File): Promise<string> => {
  const url = URL.createObjectURL(file);
  try {
    // An image element can open every kind of photo the phone can show, and turns it the right way up.
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const { naturalWidth: width, naturalHeight: height } = picture;
    const scale = Math.min(1, MAX / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Takes or chooses a photo. Gives back null if none was chosen, and fails if it cannot be read. */
export const pickPhoto = (_from: 'camera' | 'library'): Promise<string | null> =>
  new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    // Safari can lose a file input that is not on the page.
    input.hidden = true;
    document.body.append(input);
    input.addEventListener('cancel', () => {
      input.remove();
      resolve(null);
    });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.remove();
      if (file) shrink(file).then(resolve, reject);
      else resolve(null);
    });
    input.click();
  });
