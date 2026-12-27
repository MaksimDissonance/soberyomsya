import http from "node:http";

function probe(port) {
  return new Promise((resolve) => {
    const request = http.get(
      {
        host: "127.0.0.1",
        port,
        path: "/api/health",
        timeout: 800,
        agent: false,
      },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () => {
          if (response.statusCode !== 200) {
            resolve(false);
            return;
          }
          try {
            const data = JSON.parse(body);
            resolve(Boolean(data && data.ok === true && data.db === "ok"));
          } catch {
            resolve(false);
          }
        });
      },
    );
    request.on("timeout", () => {
      request.destroy();
      resolve(false);
    });
    request.on("error", () => resolve(false));
  });
}

for (let port = 3000; port <= 3010; port += 1) {
  if (await probe(port)) {
    console.log(`http://127.0.0.1:${port}`);
    break;
  }
}
