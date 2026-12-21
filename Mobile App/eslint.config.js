const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([expo, { ignores: ['android/*', 'ios/*', '.expo/*', 'node_modules/*', 'tools/make-brand-art.mjs'] }]);
