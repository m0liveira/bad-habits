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
jest.mock('react-native-keyboard-controller', () =>
  jest.requireActual('react-native-keyboard-controller/jest'),
);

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
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  setNotificationCategoryAsync: jest.fn(async () => null),
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  registerTaskAsync: jest.fn(async () => null),
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date', DAILY: 'daily' },
}));
// The app's own Android module (modules/app-night-mode): a spy, so tests can see what Android is told.
jest.mock('./modules/app-night-mode', () => ({ setAppNightMode: jest.fn() }));
jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskDefined: jest.fn(() => false),
}));
// expo-file-system's File/Directory/Paths API over an in-memory map of URI → text. Tests reach the
// map and the failure switch through `jest.requireMock('expo-file-system').__mock`.
jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  let failNext = false;
  const join = (parts: (string | { uri: string })[]): string =>
    parts
      .map((p) => (typeof p === 'string' ? p : p.uri))
      .map((p, i) => (i === 0 ? p.replace(/\/+$/, '') : p.replace(/^\/+|\/+$/g, '')))
      .join('/');
  class Directory {
    readonly uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
  }
  class File {
    readonly uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    get name(): string {
      return this.uri.slice(this.uri.lastIndexOf('/') + 1);
    }
    async write(content: string): Promise<void> {
      if (failNext) {
        failNext = false;
        // As on a full disk: the file is cut short, then the write fails.
        files.set(this.uri, content.slice(0, Math.floor(content.length / 2)));
        throw new Error('No space left on device');
      }
      files.set(this.uri, content);
    }
    async text(): Promise<string> {
      const content = files.get(this.uri);
      if (content === undefined) throw new Error(`File not found: ${this.uri}`);
      return content;
    }
    delete(): void {
      files.delete(this.uri);
    }
    async move(destination: File, options?: { overwrite?: boolean }): Promise<void> {
      const content = files.get(this.uri);
      if (content === undefined) throw new Error(`File not found: ${this.uri}`);
      if (files.has(destination.uri) && !options?.overwrite) {
        throw new Error(`Destination already exists: ${destination.uri}`);
      }
      files.delete(this.uri);
      files.set(destination.uri, content);
      (this as { uri: string }).uri = destination.uri;
    }
  }
  return {
    File,
    Directory,
    Paths: { cache: new Directory('file:///cache'), document: new Directory('file:///document') },
    __mock: {
      files,
      /** The next write leaves a cut-short file and rejects, as on a full disk. */
      failNextWrite: () => {
        failNext = true;
      },
    },
  };
});
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'file:///cache/recap.png'),
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));

// @gorhom/bottom-sheet cannot render under jest. This stand-in mounts the sheet
// content only between present() and dismiss(), and like the real modal it calls
// onDismiss after any dismissal. The 'sheet-user-dismiss' button simulates a drag
// or scrim dismissal. Like the real modal (v5), dismiss() on a sheet that is not open
// leaves it stuck in "dismissing": every later present() is ignored.
jest.mock('@gorhom/bottom-sheet', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View, Pressable, TextInput, ScrollView } =
    jest.requireActual<typeof import('react-native')>('react-native');
  // Tests read the props the last BottomSheetModal render received.
  const modalProps: { last?: object } = {};
  // Marked so tests can tell a sheet-aware input from a plain TextInput.
  const BottomSheetTextInput = React.forwardRef(function BottomSheetTextInput(
    props: React.ComponentProps<typeof TextInput>,
    ref: React.Ref<React.ElementRef<typeof TextInput>>,
  ) {
    return React.createElement(TextInput, { testID: 'sheet-text-input', ...props, ref });
  });
  const Passthrough = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, null, children);
  const BottomSheetModal = React.forwardRef(function BottomSheetModal(
    props: { children?: React.ReactNode; onDismiss?: () => void },
    ref: React.Ref<{ present(): void; dismiss(): void }>,
  ) {
    modalProps.last = props;
    const [open, setOpen] = React.useState(false);
    const openRef = React.useRef(false);
    const stuck = React.useRef(false);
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
        if (stuck.current) return;
        openRef.current = true;
        setOpen(true);
      },
      dismiss: () => {
        if (!openRef.current) stuck.current = true;
        close();
      },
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
    __modalProps: modalProps,
    BottomSheetModal,
    BottomSheetModalProvider: ({ children }: { children?: React.ReactNode }) => children,
    BottomSheetView: Passthrough,
    BottomSheetScrollView: React.forwardRef(function BottomSheetScrollView(
      props: React.ComponentProps<typeof ScrollView>,
      ref: React.Ref<React.ElementRef<typeof ScrollView>>,
    ) {
      return React.createElement(ScrollView, { testID: 'sheet-scroll', ...props, ref });
    }),
    BottomSheetTextInput,
    BottomSheetBackdrop: () => null,
    useBottomSheetTimingConfigs: (config: object) => config,
  };
});
