import { Screen } from '@/components/ui';
import { SleepOverview } from '@/components/sleep/SleepOverview';

export default function Sleep() {
  return (
    <Screen back title="Sommeil" subtitle="Tes nuits, leur durée et leur régularité.">
      <SleepOverview />
    </Screen>
  );
}
