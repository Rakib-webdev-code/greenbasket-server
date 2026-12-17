import express from 'express';

const app = express();
const port = Number(process.env.PORT ?? 4000);

app.get('/api/health', (_request, response) => {
  response.json({ success: true, data: { status: 'ok' } });
});

app.listen(port, () => {
  console.log(`GreenBasket API listening on port ${port}`);
});
