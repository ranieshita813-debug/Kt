export default {
  name: 'kt-demo',
  env: process.env.APP_ENV ?? 'production',
  debug: process.env.APP_DEBUG === 'true',
};
