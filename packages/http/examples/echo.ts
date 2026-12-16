// npm run echo   then in another terminal:   nc localhost 7000
import { startEchoServer } from '../src/index.js';

const server = await startEchoServer(7000);
console.log(`echo server on tcp://localhost:${server.port}`);
