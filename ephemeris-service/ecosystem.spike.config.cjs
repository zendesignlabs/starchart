module.exports = {
  apps: [
    {
      name: 'ephemeris-service-spike',
      script: 'dist/server.js',
      watch: false,
      env: {
        NODE_ENV: 'production',
        PORT: '3002',
      },
    },
  ],
};
