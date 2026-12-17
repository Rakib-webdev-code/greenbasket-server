import { app } from './create-app.js';
import { env } from './config/env.js';

app.listen(env.PORT, () => {
  console.log(`GreenBasket API listening on port ${env.PORT}`);
});
