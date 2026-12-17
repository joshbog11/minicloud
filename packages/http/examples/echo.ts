import { startEchoServer } from "../src/index.js";

const server = await startEchoServer(7001);
console.log(`echo server on tcp://localhost:${server.port}`);
