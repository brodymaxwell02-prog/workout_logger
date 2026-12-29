/** Hands a file to the person. Gives back false if they closed the share sheet. */
export const saveFile = async (name: string, text: string): Promise<boolean> => {
  const file = new File([text], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      // Sharing did not work, so download it instead.
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return true;
};

/** Asks for a file and reads it. Gives back null if none was chosen. */
export const pickFile = (): Promise<string | null> =>
  new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    // Safari can lose a file input that is not on the page.
    input.hidden = true;
    document.body.append(input);
    const done = (text: string | null) => {
      input.remove();
      resolve(text);
    };
    input.addEventListener('cancel', () => done(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) done(null);
      // An unreadable file is reported the same way as one that is not a backup.
      else file.text().then(done, () => done(''));
    });
    input.click();
  });
