import { createTriageServer } from "./app.mjs";

const server = createTriageServer();
server.listen(Number(process.env.PORT || 3000), "127.0.0.1", () => {
  console.log(`http://127.0.0.1:${server.address().port}`);
});
