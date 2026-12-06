import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`Salon CRM API on http://localhost:${config.port}`);
});
