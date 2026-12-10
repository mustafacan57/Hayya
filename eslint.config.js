// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'supabase/functions/*'],
  },
  {
    rules: {
      // React Native'de <Text> içinde HTML entity yok; Türkçe kesme işaretleri (İmsak'a) için gereksiz.
      'react/no-unescaped-entities': 'off',
    },
  },
]);
