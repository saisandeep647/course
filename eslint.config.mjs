import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'lottie.min.js']
  },
  firebaseRulesPlugin.configs['flat/recommended']
];
