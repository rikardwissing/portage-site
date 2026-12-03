const destinations = new Map([
  ["portage.rikard.dev", "portageplayer.com"],
  ["tv.rikard.dev", "tv.portageplayer.com"],
  ["chromecast.rikard.dev", "chromecast.portageplayer.com"],
]);

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const hostname = destinations.get(url.hostname);
    if (!hostname) return new Response("Not found", { status: 404 });

    // Apple verifies old installs against their original hostname without following redirects.
    const isAssociation = url.hostname === "tv.rikard.dev" &&
      url.pathname === "/.well-known/apple-app-site-association";
    url.protocol = "https:";
    url.hostname = hostname;
    if (isAssociation && (request.method === "GET" || request.method === "HEAD")) {
      const file = await fetch(url, { method: request.method, redirect: "manual" });
      const result = new Response(file.body, file);
      if (file.ok) result.headers.set("Content-Type", "application/json");
      return result;
    }

    return Response.redirect(url, 308);
  },
};
