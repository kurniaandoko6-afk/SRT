import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'appsscript/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
