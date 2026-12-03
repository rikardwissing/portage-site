const receivers = new Map([
  ["tv.rikard.dev", "tv.portageplayer.com"],
  ["chromecast.rikard.dev", "chromecast.portageplayer.com"],
]);

export default {
  async fetch(request) {
    const publicURL = new URL(request.url);
    if (publicURL.hostname === "portage.rikard.dev") {
      publicURL.protocol = "https:";
      publicURL.hostname = "portageplayer.com";
      return Response.redirect(publicURL, 308);
    }

    const origin = receivers.get(publicURL.hostname);
    if (!origin) return new Response("Not found", { status: 404 });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const originURL = new URL(publicURL);
    originURL.protocol = "https:";
    originURL.hostname = origin;
    const headers = new Headers();
    for (const header of ["Range", "If-Range", "If-None-Match", "If-Modified-Since"]) {
      if (request.headers.has(header)) headers.set(header, request.headers.get(header));
    }
    const asset = await fetch(originURL, { method: request.method, headers, redirect: "manual" });
    const output = new Response(asset.body, asset);
    const location = output.headers.get("Location");
    if (location && asset.status >= 300 && asset.status < 400) {
      const next = new URL(location, originURL);
      if (next.hostname === origin) {
        next.hostname = publicURL.hostname;
        output.headers.set("Location", next.href);
      }
    }
    if (asset.ok && publicURL.pathname === "/.well-known/apple-app-site-association") {
      output.headers.set("Content-Type", "application/json");
    }
    return output;
  },
};
