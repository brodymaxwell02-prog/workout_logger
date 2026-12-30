import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from './Text';

/** The license of everything by others in the app. It is long, so it loads after the page has opened. */
export const Licenses = () => {
  const [list, setList] = useState<string[][]>([]);
  useEffect(() => void import('../../assets/data/licenses.json').then((file) => setList(file.default), () => {}), []);
  return (
    <>
      {list.map(([name, text]) => (
        <View key={name} style={{ gap: 4 }}>
          <Text kind="label" heading aria-level={3}>{name}</Text>
          <Text kind="small" color="mute">{text}</Text>
        </View>
      ))}
    </>
  );
};
