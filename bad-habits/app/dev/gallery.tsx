import { useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Redirect, useRouter } from 'expo-router';
import { NotificationDiagnostics } from '@/dev/NotificationDiagnostics';
import { seedMoments } from '@/dev/seedMoments';
import { seedRecap } from '@/dev/seedRecap';
import { initI18n } from '@/i18n';
import { useStoreApi } from '@/state/store';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { EmptyState } from '@/ui/EmptyState';
import { Field } from '@/ui/Field';
import { ProgressBar } from '@/ui/ProgressBar';
import { QuickLogButton } from '@/ui/QuickLogButton';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { Sheet } from '@/ui/Sheet';
import { Snackbar } from '@/ui/Snackbar';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

initI18n();

type Period = 'day' | 'week' | 'month';
const periods: { value: Period; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

/** Dev-only catalogue of every primitive in its states. Local state only, apart from the seed buttons. */
function Gallery(p: { scheme: 'light' | 'dark'; onToggle(): void }) {
  const { space } = useTheme();
  const store = useStoreApi();
  const router = useRouter();
  const [period, setPeriod] = useState<Period>('week');
  const [done, setDone] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [snack, setSnack] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tab, setTab] = useState<Period>('day');
  const [name, setName] = useState('');

  return (
    <Screen scroll testID="gallery">
      <View style={{ gap: space.lg, paddingVertical: space.lg }}>
        <Button
          label={`Scheme: ${p.scheme} (tap to switch)`}
          tone="secondary"
          onPress={p.onToggle}
        />

        <Button
          label="Seed level-up and finish habits (writes data)"
          tone="secondary"
          onPress={() => seedMoments(store)}
        />

        <Button
          label="Seed a past year (writes data)"
          tone="secondary"
          onPress={() => seedRecap(store)}
        />

        <Button
          label="Preview this year's recap (your data, no writes)"
          tone="secondary"
          onPress={() => router.push(`/recap/${store.getState().today.slice(0, 4)}?preview=1`)}
        />

        <SectionHeader title="Notifications" />
        <NotificationDiagnostics />

        <SectionHeader title="Buttons" trailing="ends Sun" />
        <Button label="Primary" onPress={() => {}} />
        <Button label="Secondary" tone="secondary" onPress={() => {}} />
        <Button label="Delete habit" tone="danger" onPress={() => {}} />
        <Button label="Disabled" disabled onPress={() => {}} />

        <SectionHeader title="Cards and progress" />
        <Card>
          <Text variant="heading">Gym</Text>
          <ProgressBar value={1} max={3} pace={2} tone="onPace" accessibilityLabel="On pace" />
          <ProgressBar value={1} max={3} pace={2} tone="behind" accessibilityLabel="Behind" />
          <ProgressBar value={4} max={3} pace={3} tone="over" accessibilityLabel="Over the limit" />
          <ProgressBar value={0} max={3} tone="onPace" accessibilityLabel="Empty" />
        </Card>
        <Card onPress={() => {}} accessibilityLabel="Pressable card">
          <Text>Pressable card</Text>
        </Card>

        <SectionHeader title="Quick log" />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <QuickLogButton
            glyph="check"
            done={done}
            onPress={() => setDone(!done)}
            accessibilityLabel="Toggle check"
          />
          <QuickLogButton glyph="plus" done={false} onPress={() => {}} accessibilityLabel="Plus" />
          <QuickLogButton glyph="plus" done onPress={() => {}} accessibilityLabel="Plus done" />
          <QuickLogButton glyph="check" done onPress={() => {}} accessibilityLabel="Done" />
        </View>

        <SectionHeader title="Form" />
        <Field label="Period">
          <SegmentedControl
            options={periods}
            value={period}
            onChange={(v: Period) => setPeriod(v)}
            accessibilityLabel="Period"
          />
        </Field>
        <Field label="Period (read-only)">
          <SegmentedControl
            options={periods}
            value="week"
            onChange={() => {}}
            readOnly
            accessibilityLabel="Period"
          />
        </Field>
        <TextField label="Name" value={name} onChangeText={setName} helper="A short, kind name." />
        <TextField label="With error" value="" error="Give it a short name." />

        <SectionHeader title="Tabs and empty states" />
        <SegmentedTabs
          accessibilityLabel="Period"
          value={tab}
          onChange={(v: Period) => setTab(v)}
          tabs={[
            { value: 'day', label: 'Daily', count: '1 of 3 met' },
            { value: 'week', label: 'Weekly', count: '2 of 2 met' },
            { value: 'month', label: 'Monthly' },
          ]}
        />
        <EmptyState
          illustration="journal"
          title="Nothing here yet"
          body="Start with one small habit."
          action={<Button label="Add a habit" onPress={() => {}} />}
        />
        <EmptyState
          illustration="shelf"
          title="The shelf is quiet"
          body="Finished habits rest here."
        />

        <SectionHeader title="Overlays" />
        <Button label="Open confirm dialog" tone="secondary" onPress={() => setConfirm(true)} />
        <Button label="Open sheet" tone="secondary" onPress={() => setSheet(true)} />
        <Button label="Show snackbar" tone="secondary" onPress={() => setSnack(true)} />
      </View>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Sheet title">
        <Text>Sheet content</Text>
        <Button label="Close" onPress={() => setSheet(false)} />
      </Sheet>
      <ConfirmDialog
        open={confirm}
        title="Delete this habit?"
        body="Its history goes with it."
        cancelLabel="Cancel"
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => setConfirm(false)}
      />
      <Snackbar
        message="Entry deleted"
        actionLabel="Undo"
        onAction={() => setSnack(false)}
        visible={snack}
        onHide={() => setSnack(false)}
      />
    </Screen>
  );
}

export default function GalleryRoute() {
  const [scheme, setScheme] = useState<'light' | 'dark'>('light');
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider forcedScheme={scheme}>
        <BottomSheetModalProvider>
          <Gallery
            scheme={scheme}
            onToggle={() => setScheme(scheme === 'light' ? 'dark' : 'light')}
          />
        </BottomSheetModalProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
