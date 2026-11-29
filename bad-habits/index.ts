// The app entry. The notification task must be defined before expo-router starts: when Android
// runs the bundle headless for a notification action, no route (not even _layout) is loaded.
import './src/notifications/backgroundTask';
import 'expo-router/entry';
