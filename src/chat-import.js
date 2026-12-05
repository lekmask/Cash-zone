const extractChatGPTPairs = payload => {
  const conversations = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.conversations)
      ? payload.conversations
      : [payload];
  const pairs = [];

  for (const conversation of conversations) {
    const mapping = conversation?.mapping;
    if (!mapping || typeof mapping !== "object") continue;
    const messages = Object.values(mapping)
      .map(node => node?.message)
      .filter(Boolean)
      .map(message => {
        const role = message?.author?.role;
        const parts = message?.content?.parts;
        const content = Array.isArray(parts)
          ? parts.map(part => typeof part === "string" ? part : part?.text || "").join("\n").trim()
          : typeof message?.content?.text === "string" ? message.content.text.trim() : "";
        return { role, content, createdAt: Number(message.create_time || 0) };
      })
      .filter(message => ["user", "assistant"].includes(message.role) && message.content)
      .sort((a, b) => a.createdAt - b.createdAt);

    let pendingUser = "";
    for (const message of messages) {
      if (message.role === "user") {
        pendingUser = pendingUser ? pendingUser + "\n\n" + message.content : message.content;
      } else if (pendingUser) {
        pairs.push({
          user: pendingUser.slice(0, 5000),
          assistant: message.content.slice(0, 12000)
        });
        pendingUser = "";
      }
    }
  }
  return pairs;
};

export default extractChatGPTPairs;
