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
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react-native',
            'expo-*',
            'drizzle-orm*',
            '@/data/*',
            '@/state/*',
            '@/ui/*',
            '@/features/*',
          ],
        },
      ],
    },
  },
]);
