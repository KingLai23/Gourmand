// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Edge Function entry points run on Deno (npm: imports, Deno globals), not React Native.
    ignores: ['dist/*', 'supabase/functions/*/index.ts'],
  },
]);
