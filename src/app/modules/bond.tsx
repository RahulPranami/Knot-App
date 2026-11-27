import { Stack } from 'expo-router';

import { BondWorldScreen } from '@/features/bond/components/BondWorldScreen';

export default function BondModuleRoute() {
  return (
    <>
      <Stack.Screen options={{ title: 'Bond World' }} />
      <BondWorldScreen />
    </>
  );
}
