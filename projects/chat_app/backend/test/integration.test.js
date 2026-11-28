import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { io as ioClient } from "socket.io-client";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_for_integration_tests";
process.env.CLIENT_URL = "http://localhost:5173";

const { server } = await import("../server.js");
const { default: User } = await import("../models/User.js");
const { default: Message } = await import("../models/Message.js");

let mongoServer;
let baseUrl;

const waitForEvent = (socket, eventName, timeoutMs = 4000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);

    socket.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

const emitWithAck = (socket, eventName, payload) =>
  new Promise((resolve) => {
    socket.emit(eventName, payload, (response) => resolve(response));
  });

const request = async (path, { method = "GET", token, cookie, body } = {}) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, headers: res.headers, data };
};

async function runTests() {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  console.log(`Test server running at ${baseUrl}`);

  // 1. Health check & CORS policy
  {
    const res = await request("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);

    // Localhost origin allowed even when CLIENT_URL points to a deployed frontend
    const prevClientUrl = process.env.CLIENT_URL;
    process.env.CLIENT_URL = "https://deployed-frontend.example.com/, https://second.example.com";

    const localCorsRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(localCorsRes.status, 204);
    assert.equal(
      localCorsRes.headers.get("access-control-allow-origin"),
      "http://localhost:5173",
    );
    assert.equal(
      localCorsRes.headers.get("access-control-allow-credentials"),
      "true",
    );

    const prodCorsRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://deployed-frontend.example.com",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(
      prodCorsRes.headers.get("access-control-allow-origin"),
      "https://deployed-frontend.example.com",
    );

    const blockedCorsRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://unauthorized.example.com",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.notEqual(blockedCorsRes.status, 500);
    assert.equal(
      blockedCorsRes.headers.get("access-control-allow-origin"),
      null,
    );

    const vercelCorsRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://industry-schedule-s2gq.vercel.app",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(vercelCorsRes.status, 204);
    assert.equal(
      vercelCorsRes.headers.get("access-control-allow-origin"),
      "https://industry-schedule-s2gq.vercel.app",
    );

    process.env.CLIENT_URL = prevClientUrl;
    console.log("✓ Health check & CORS policy passed");
  }

  // 2. Register validation & user creation
  let userA, userB, userC;
  let tokenA, tokenB, tokenC;
  let cookieA;

  {
    const badEmail = await request("/api/auth/register", {
      method: "POST",
      body: { name: "Bad", email: "not-an-email", password: "password123" },
    });
    assert.equal(badEmail.status, 400);

    const badPass = await request("/api/auth/register", {
      method: "POST",
      body: { name: "Bad", email: "bad@example.com", password: "123" },
    });
    assert.equal(badPass.status, 400);

    const regA = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: "Alice",
        email: "alice@example.com",
        password: "password123",
      },
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.data.token);
    assert.equal(regA.data.user.password, undefined);
    const setCookieHeader = regA.headers.get("set-cookie");
    assert.ok(setCookieHeader && setCookieHeader.includes("jwt="));
    cookieA = setCookieHeader.split(";")[0];
    userA = regA.data.user;
    tokenA = regA.data.token;

    const dbAlice = await User.findById(userA._id).select("+password");
    assert.notEqual(dbAlice.password, "password123");
    assert.ok(dbAlice.password.startsWith("$2"));

    const dup = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: "Alice2",
        email: "ALICE@example.com",
        password: "password123",
      },
    });
    assert.equal(dup.status, 409);

    const regB = await request("/api/auth/register", {
      method: "POST",
      body: { name: "Bob", email: "bob@example.com", password: "password123" },
    });
    assert.equal(regB.status, 201);
    userB = regB.data.user;
    tokenB = regB.data.token;

    const regC = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: "Charlie",
        email: "charlie@example.com",
        password: "password123",
      },
    });
    assert.equal(regC.status, 201);
    userC = regC.data.user;
    tokenC = regC.data.token;

    console.log("✓ Auth registration & validation passed");
  }

  // 3. Login & /me
  {
    const badLoginEmail = await request("/api/auth/login", {
      method: "POST",
      body: { email: "bad", password: "password123" },
    });
    assert.equal(badLoginEmail.status, 400);

    const wrongPass = await request("/api/auth/login", {
      method: "POST",
      body: { email: "alice@example.com", password: "wrongpassword" },
    });
    assert.equal(wrongPass.status, 401);

    const loginA = await request("/api/auth/login", {
      method: "POST",
      body: { email: "alice@example.com", password: "password123" },
    });
    assert.equal(loginA.status, 200);
    assert.equal(loginA.data.user.password, undefined);
    tokenA = loginA.data.token;

    const unauthMe = await request("/api/auth/me");
    assert.equal(unauthMe.status, 401);

    const meCookie = await request("/api/auth/me", { cookie: cookieA });
    assert.equal(meCookie.status, 200);
    assert.equal(meCookie.data.user.email, "alice@example.com");
    assert.equal(meCookie.data.user.password, undefined);

    console.log("✓ Auth login & /me passed");
  }

  // 4. User APIs
  {
    const unauthUsers = await request("/api/users");
    assert.equal(unauthUsers.status, 401);

    const usersRes = await request("/api/users", { token: tokenA });
    assert.equal(usersRes.status, 200);
    assert.equal(usersRes.data.users.length, 2);
    assert.ok(
      usersRes.data.users.every(
        (u) => u._id !== userA._id && u.password === undefined,
      ),
    );

    const singleUserRes = await request(`/api/users/${userB._id}`, {
      token: tokenA,
    });
    assert.equal(singleUserRes.status, 200);
    assert.equal(singleUserRes.data.user.name, "Bob");
    assert.equal(singleUserRes.data.user.password, undefined);

    const invalidIdRes = await request("/api/users/not-a-valid-id", {
      token: tokenA,
    });
    assert.equal(invalidIdRes.status, 400);

    const fakeId = new mongoose.Types.ObjectId().toString();
    const notFoundUser = await request(`/api/users/${fakeId}`, {
      token: tokenA,
    });
    assert.equal(notFoundUser.status, 404);

    console.log("✓ User APIs passed");
  }

  // 5. Messaging REST APIs & privacy
  {
    const invalidReceiver = await request("/api/messages/send/invalid-id", {
      method: "POST",
      token: tokenA,
      body: { text: "Hello" },
    });
    assert.equal(invalidReceiver.status, 400);

    const selfMsg = await request(`/api/messages/send/${userA._id}`, {
      method: "POST",
      token: tokenA,
      body: { text: "Hello me" },
    });
    assert.equal(selfMsg.status, 400);

    const emptyText = await request(`/api/messages/send/${userB._id}`, {
      method: "POST",
      token: tokenA,
      body: { text: "   " },
    });
    assert.equal(emptyText.status, 400);

    const send1 = await request(`/api/messages/send/${userB._id}`, {
      method: "POST",
      token: tokenA,
      body: { text: "Hi Bob!" },
    });
    assert.equal(send1.status, 201);
    assert.equal(send1.data.data.isSeen, false);

    const send2 = await request(`/api/messages/send/${userA._id}`, {
      method: "POST",
      token: tokenB,
      body: { text: "Hey Alice!" },
    });
    assert.equal(send2.status, 201);

    // Charlie cannot see Alice <-> Bob conversation
    const charlieCheck = await request(`/api/messages/${userA._id}`, {
      token: tokenC,
    });
    assert.equal(charlieCheck.status, 200);
    assert.equal(charlieCheck.data.messages.length, 0);

    // Bob fetches conversation with Alice -> chronological order & Alice's message marked seen
    const bobHistory = await request(`/api/messages/${userA._id}`, {
      token: tokenB,
    });
    assert.equal(bobHistory.status, 200);
    assert.equal(bobHistory.data.messages.length, 2);
    assert.equal(bobHistory.data.messages[0].text, "Hi Bob!");
    assert.equal(bobHistory.data.messages[1].text, "Hey Alice!");

    const seenInDb = await Message.findById(send1.data.data._id);
    assert.equal(seenInDb.isSeen, true);

    console.log("✓ Messaging REST APIs & conversation isolation passed");
  }

  // 6. Socket.IO Real-Time System
  {
    // Unauthenticated socket rejected
    await new Promise((resolve, reject) => {
      const badSocket = ioClient(baseUrl, {
        autoConnect: true,
        reconnection: false,
      });
      badSocket.on("connect", () => {
        badSocket.close();
        reject(new Error("Unauthenticated socket should not connect"));
      });
      badSocket.on("connect_error", () => {
        badSocket.close();
        resolve();
      });
    });

    const socketA = ioClient(baseUrl, {
      auth: { token: tokenA },
      reconnection: false,
    });
    await waitForEvent(socketA, "userOnline");

    const userOnlinePromise = waitForEvent(socketA, "userOnline");
    const socketB = ioClient(baseUrl, {
      auth: { token: tokenB },
      reconnection: false,
    });
    const onlineEvent = await userOnlinePromise;
    assert.equal(onlineEvent.userId, userB._id);
    assert.equal(onlineEvent.isOnline, true);

    const socketC = ioClient(baseUrl, {
      auth: { token: tokenC },
      reconnection: false,
    });
    await waitForEvent(socketC, "userOnline");

    const dbBobOnline = await User.findById(userB._id);
    assert.equal(dbBobOnline.isOnline, true);

    // Real-time sendMessage from Alice -> Bob (Charlie must NOT receive it)
    let charlieReceived = false;
    socketC.on("receiveMessage", () => {
      charlieReceived = true;
    });

    const receivePromise = waitForEvent(socketB, "receiveMessage");
    const sendAck = await emitWithAck(socketA, "sendMessage", {
      receiverId: userB._id,
      text: "Real-time hello Bob!",
    });
    assert.equal(sendAck.success, true);
    assert.ok(sendAck.message._id);

    const receivedMsg = await receivePromise;
    assert.equal(receivedMsg.text, "Real-time hello Bob!");
    assert.equal(receivedMsg.sender, userA._id);
    assert.equal(receivedMsg.receiver, userB._id);

    // Verify saved in MongoDB
    const persistedMsg = await Message.findById(receivedMsg._id);
    assert.ok(persistedMsg);
    assert.equal(persistedMsg.isSeen, false);

    // Real-time messageSeen from Bob -> Alice
    const seenPromise = waitForEvent(socketA, "messageSeen");
    const seenAck = await emitWithAck(socketB, "messageSeen", {
      senderId: userA._id,
      messageIds: [receivedMsg._id],
    });
    assert.equal(seenAck.success, true);
    assert.equal(seenAck.modifiedCount, 1);

    const seenEvent = await seenPromise;
    assert.equal(seenEvent.seenBy, userB._id);

    const updatedMsg = await Message.findById(receivedMsg._id);
    assert.equal(updatedMsg.isSeen, true);

    // REST sendMessage also delivers in real time to receiver
    const restReceivePromise = waitForEvent(socketB, "receiveMessage");
    const restSend = await request(`/api/messages/send/${userB._id}`, {
      method: "POST",
      token: tokenA,
      body: { text: "Via REST with socket push!" },
    });
    assert.equal(restSend.status, 201);
    const restReceived = await restReceivePromise;
    assert.equal(restReceived.text, "Via REST with socket push!");

    assert.equal(
      charlieReceived,
      false,
      "Charlie should not receive private messages",
    );

    // Disconnection -> userOffline
    const offlinePromise = waitForEvent(socketA, "userOffline");
    socketB.disconnect();
    const offlineEvent = await offlinePromise;
    assert.equal(offlineEvent.userId, userB._id);
    assert.equal(offlineEvent.isOnline, false);

    const dbBobOffline = await User.findById(userB._id);
    assert.equal(dbBobOffline.isOnline, false);

    socketA.disconnect();
    socketC.disconnect();

    console.log("✓ Socket.IO real-time events passed");
  }

  // 7. Logout
  {
    const logoutRes = await request("/api/auth/logout", {
      method: "POST",
      token: tokenA,
    });
    assert.equal(logoutRes.status, 200);
    const dbAlice = await User.findById(userA._id);
    assert.equal(dbAlice.isOnline, false);
    console.log("✓ Logout passed");
  }

  console.log("\nAll integration tests passed successfully!");
}

try {
  await runTests();
} finally {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
  server.close();
}
