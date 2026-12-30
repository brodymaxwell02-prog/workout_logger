import { Image, View, type ImageSourcePropType } from 'react-native';
import type { Exercise } from '@/domain/library';
import { useApp } from '@/state/app';
import bands from '../../assets/gear/bands.webp';
import barbell from '../../assets/gear/barbell.webp';
import bodyweight from '../../assets/gear/bodyweight.webp';
import cable from '../../assets/gear/cable.webp';
import dumbbell from '../../assets/gear/dumbbell.webp';
import exerciseball from '../../assets/gear/exerciseball.webp';
import ezbar from '../../assets/gear/ezbar.webp';
import kettlebell from '../../assets/gear/kettlebell.webp';
import landmine from '../../assets/gear/landmine.webp';
import machine from '../../assets/gear/machine.webp';
import medicineball from '../../assets/gear/medicineball.webp';
import plate from '../../assets/gear/plate.webp';
import sandbag from '../../assets/gear/sandbag.webp';
import smithmachine from '../../assets/gear/smithmachine.webp';
import suspension from '../../assets/gear/suspension.webp';
import trapbar from '../../assets/gear/trapbar.webp';

const PICTURES: Record<string, ImageSourcePropType> = {
  Bands: bands, Barbell: barbell, Bodyweight: bodyweight, Cable: cable, Dumbbell: dumbbell, 'Exercise ball': exerciseball, 'EZ bar': ezbar,
  Kettlebell: kettlebell, Landmine: landmine, Machine: machine, 'Medicine ball': medicineball, Plate: plate, Sandbag: sandbag,
  'Smith machine': smithmachine, Suspension: suspension, 'Trap bar': trapbar,
};

/** The person's own photo of an exercise if there is one, or a picture of its equipment. */
export const Gear = ({ exercise, big }: { exercise: Exercise; big?: boolean }) => {
  const photo = useApp((s) => s.photos[exercise.id]);
  const box = big
    ? ({ width: '100%', height: 200, borderRadius: 18, backgroundColor: '#2a1719' } as const)
    : { width: 56, height: 56, borderRadius: 14, backgroundColor: '#24282a' };
  return (
    <View style={{ ...box, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Image
        source={photo ? { uri: photo } : (PICTURES[exercise.equipment] ?? plate)}
        // Rows say the name next to the picture, so only the big one needs describing.
        // The web version of Image reads its description from `aria-label`, not `alt`.
        aria-label={big ? (photo ? `Your photo of ${exercise.name}` : exercise.equipment) : undefined}
        resizeMode={photo ? 'cover' : 'contain'}
        style={photo ? { width: '100%', height: '100%' } : { width: big ? '78%' : 46, height: big ? 165 : 46 }}
      />
    </View>
  );
};
