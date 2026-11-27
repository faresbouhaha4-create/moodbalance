import { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, Text } from '@/components/ui';
import { useCountryOverride, useCrisisCountries } from '@/hooks/useCrisisResources';
import { spacing } from '@/theme/tokens';

/** Change the country used for emergency numbers. Lists only countries with verified numbers. */
export function CountryPicker({ current, currentName }: { current: string | null; currentName: string | null }) {
  const [open, setOpen] = useState(false);
  const countries = useCrisisCountries();
  const setCountry = useCountryOverride((s) => s.set);

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
        <Text variant="small" muted style={{ flex: 1 }}>
          {currentName ? `Numéros pour : ${currentName}` : current ? `Pays détecté : ${current}` : 'Pays inconnu'}
        </Text>
        <Button label={open ? 'Fermer' : 'Changer de pays'} variant="quiet" compact onPress={() => setOpen(!open)} />
      </View>
      {open && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {countries.map((c) => (
            <Chip
              key={c.code}
              label={c.name}
              selected={c.code === current}
              onPress={() => {
                setCountry(c.code);
                setOpen(false);
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
