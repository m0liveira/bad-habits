const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*', '.superpowers/*', 'drizzle/*'],
  },
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react/*',
            'react-native',
            'react-native-*',
            'expo',
            'expo-*',
            '@expo/*',
            'drizzle-orm*',
            '@/data',
            '@/data/*',
            '@/state',
            '@/state/*',
            '@/ui',
            '@/ui/*',
            '@/features',
            '@/features/*',
            '**/data',
            '**/data/**',
            '**/state',
            '**/state/**',
            '**/ui',
            '**/ui/**',
            '**/features',
            '**/features/**',
          ],
        },
      ],
    },
  },
]);
