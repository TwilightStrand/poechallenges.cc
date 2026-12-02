import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readBodyWithLimit } from "@/lib/read-body";

function streamedRequest(chunks: string[]) {
	const encoder = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
			controller.close();
		},
	});
	return { headers: new Headers(), body };
}

describe("readBodyWithLimit", () => {
	test("returns the body when it fits", async () => {
		const request = new Request("http://localhost/", {
			method: "PUT",
			body: '{"ok":true}',
		});
		assert.equal(await readBodyWithLimit(request, 64), '{"ok":true}');
	});

	test("rejects on the declared length before reading anything", async () => {
		const request = new Request("http://localhost/", {
			method: "PUT",
			body: "x".repeat(100),
		});
		assert.equal(await readBodyWithLimit(request, 10), null);
	});

	test("stops a body with no declared length once it passes the cap", async () => {
		const request = streamedRequest(["aaaa", "bbbb", "cccc"]);
		assert.equal(await readBodyWithLimit(request, 6), null);
	});

	test("reassembles multi-byte characters split across chunks", async () => {
		const bytes = new TextEncoder().encode("ø");
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(bytes.slice(0, 1));
				controller.enqueue(bytes.slice(1));
				controller.close();
			},
		});
		const request = { headers: new Headers(), body };
		assert.equal(await readBodyWithLimit(request, 64), "ø");
	});
});
