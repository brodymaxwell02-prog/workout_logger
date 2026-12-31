import { useState } from 'react';
import { Platform, TextInput, type TextInputProps } from 'react-native';

/**
 * A text box that does not write its own text again while someone types in it.
 *
 * On iPhones, React Native answers the first letter in an empty box by writing the same text once more, a moment later.
 * A key tapped at that moment is lost, so 100 could become 10. It only does that when the text it was given changes, so
 * here it keeps the old one for as long as the box itself already shows the right text.
 */
const Quiet = ({ value = '', onChangeText, onBlur, ...rest }: TextInputProps) => {
  const [typed, setTyped] = useState<{ text: string; given: string } | null>(null);
  const given = typed && typed.text === value ? typed.given : null;
  return (
    <TextInput
      {...rest}
      {...(given === null ? { value } : { defaultValue: given })}
      onChangeText={(text) => {
        setTyped({ text, given: given ?? value });
        onChangeText?.(text);
      }}
      onBlur={(e) => {
        setTyped(null);
        onBlur?.(e);
      }}
    />
  );
};

export const Input = (props: TextInputProps) => (Platform.OS === 'ios' ? <Quiet {...props} /> : <TextInput {...props} />);
