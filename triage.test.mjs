import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { createTriageServer } from "./app.mjs";

const server = createTriageServer();
let endpoint;

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  endpoint = `http://127.0.0.1:${server.address().port}/api/triage`;
});
after(() => new Promise((resolve) => server.close(resolve)));

function post(body) {
  return fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body });
}

for (const body of ["", "{", "null", "[]", "{}", '{"text":42}', '{"text":""}', '{"text":"  "}']) {
  test(`invalid input: ${JSON.stringify(body)}`, async () => {
    const reply = await post(body);
    assert.equal(reply.status, 400);
    assert.deepEqual(await reply.json(), { status: "invalid_input" });
  });
}

for (const [text, topic] of [["Когда доставка?", "delivery"], ["Какая цена?", "pricing"], ["Добрый день", "other"]]) {
  test(`ready: ${topic}`, async () => {
    const reply = await post(JSON.stringify({ text }));
    assert.equal(reply.status, 200);
    const data = await reply.json();
    assert.deepEqual(data, { status: "ready", topic, draft: data.draft });
    assert.equal(typeof data.draft, "string");
    assert.ok(data.draft.trim());
  });
}

for (const marker of ["timeout", "error", "bad-json", "bad-topic", "empty-draft"]) {
  test(`manual review: ${marker}`, async () => {
    const start = performance.now();
    const reply = await post(JSON.stringify({ text: `[${marker}]` }));
    assert.equal(reply.status, 200);
    assert.deepEqual(await reply.json(), { status: "manual_review", topic: null, draft: null });
    if (marker === "timeout") {
      // Allow HTTP and scheduler overhead, but catch waiting for the full 1200 ms.
      assert.ok(performance.now() - start < 900, "The model call exceeded the timeout window");
    }
  });
}
