// Gesture Handler installs native UI-runtime bindings on import, which do not exist in jest.
// This stand-in has the root view, a chainable no-op Gesture.Pan() builder and a pass-through
// GestureDetector; extend it when code uses other gestures.
jest.mock('react-native-gesture-handler', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const builder = (): object =>
    new Proxy(() => undefined, { get: () => builder, apply: () => builder() });
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    Gesture: { Pan: builder },
  };
});
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  setNotificationChannelAsync: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));

// @gorhom/bottom-sheet cannot render under jest. This stand-in mounts the sheet
// content only between present() and dismiss(), and like the real modal it calls
// onDismiss after any dismissal. The 'sheet-user-dismiss' button simulates a drag
// or scrim dismissal.
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View, Pressable, TextInput, ScrollView } =
    jest.requireActual<typeof import('react-native')>('react-native');
  const Passthrough = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  const BottomSheetModal = React.forwardRef(function BottomSheetModal(
    props: { children?: React.ReactNode; onDismiss?: () => void },
    ref: React.Ref<{ present(): void; dismiss(): void }>,
  ) {
    const [open, setOpen] = React.useState(false);
    const openRef = React.useRef(false);
    const onDismiss = React.useRef(props.onDismiss);
    React.useEffect(() => {
      onDismiss.current = props.onDismiss;
    });
    const close = () => {
      if (!openRef.current) return;
      openRef.current = false;
      setOpen(false);
      onDismiss.current?.();
    };
    React.useImperativeHandle(ref, () => ({
      present: () => {
        openRef.current = true;
        setOpen(true);
      },
      dismiss: close,
    }));
    return open
      ? React.createElement(
          View,
          { testID: 'sheet' },
          React.createElement(Pressable, { testID: 'sheet-user-dismiss', onPress: close }),
          props.children,
        )
      : null;
  });
  return {
    BottomSheetModal,
    BottomSheetModalProvider: ({ children }: { children?: React.ReactNode }) => children,
    BottomSheetView: Passthrough,
    BottomSheetScrollView: ScrollView,
    BottomSheetTextInput: TextInput,
    BottomSheetBackdrop: () => null,
    useBottomSheetTimingConfigs: (config: object) => config,
  };
});
