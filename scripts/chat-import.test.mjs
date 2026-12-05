import test from "node:test";
import assert from "node:assert/strict";
import extractChatGPTPairs from "../src/chat-import.js";

test("extracts user/assistant pairs from a ChatGPT conversations.json export", () => {
  const payload = [{
    title: "Test",
    mapping: {
      u1: { message: { author: { role: "user" }, create_time: 1, content: { parts: ["Bonjour"] } } },
      a1: { message: { author: { role: "assistant" }, create_time: 2, content: { parts: ["Bonjour !"] } } },
      s1: { message: { author: { role: "system" }, create_time: 0, content: { parts: ["ignored"] } } }
    }
  }];
  assert.deepEqual(extractChatGPTPairs(payload), [{ user: "Bonjour", assistant: "Bonjour !" }]);
});

test("joins consecutive user messages and skips assistant messages without a pending user", () => {
  const payload = [{
    mapping: {
      a0: { message: { author: { role: "assistant" }, create_time: 1, content: { parts: ["orphan"] } } },
      u1: { message: { author: { role: "user" }, create_time: 2, content: { parts: ["partie 1"] } } },
      u2: { message: { author: { role: "user" }, create_time: 3, content: { parts: ["partie 2"] } } },
      a1: { message: { author: { role: "assistant" }, create_time: 4, content: { parts: ["réponse"] } } }
    }
  }];
  assert.deepEqual(extractChatGPTPairs(payload), [{ user: "partie 1\n\npartie 2", assistant: "réponse" }]);
});

test("ignores unsupported payloads without throwing", () => {
  assert.deepEqual(extractChatGPTPairs({ not_a_chat_export: true }), []);
});
