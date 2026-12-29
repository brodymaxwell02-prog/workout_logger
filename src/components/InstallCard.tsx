import { useEffect, useState } from 'react';
import { howToInstall } from '@/data/web-app';
import { Card } from './List';
import { Text } from './Text';

/** Shown only in a browser tab. The home screen app keeps its own data, so this comes before any logging. */
export const InstallCard = () => {
  const [how, setHow] = useState<string | null>(null);
  useEffect(() => setHow(howToInstall()), []);
  if (!how) return null;
  return (
    <Card gap={6}>
      <Text kind="heading" heading>Add this app to your home screen</Text>
      <Text>{how}</Text>
      <Text kind="small" color="mute">
        Do this before you start. The home screen app and this browser tab save separately, and a browser may clear
        what it saved if you stop visiting.
      </Text>
    </Card>
  );
};
