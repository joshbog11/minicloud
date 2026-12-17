import net from "node:net";

export interface RunningServer {
  port: number;
  close(): Promise<void>;
}

/**
  A TCP echo server. Every byte a client sends is written straight back.
 */
export function startEchoServer(port = 0): Promise<RunningServer> {
  // Keep every open connection so close() can shut them down.

  const sockets = new Set<net.Socket>();

  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket)); // destroy any open connection on close
    socket.on("error", () => {}); // without this, one bad client request crashes the process

    socket.on("data", (data) => socket.write(data)); // write whatever is sent back as the response (e.g. echo "ping" returns "ping")
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject); // e.g. if the port is already in use then reject and prevent

    server.listen(port, () => {
      const { port: actual } = server.address() as net.AddressInfo;

      // handle the result and hand it back as the response
      resolve({
        port: actual,
        close: () =>
          new Promise<void>((done) => {
            for (const s of sockets) s.destroy(); // destroy any open socket connections on close
            server.close(() => done());
          }),
      });
    });
  });
}
