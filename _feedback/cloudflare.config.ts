import { bindings, defineConfig, exports } from "cf/config";

const name = "portage-feedback-intake";

export default defineConfig({
  worker: {
    name,
    entrypoint: "./worker.mjs",
    compatibilityDate: "2026-12-02",
    exports: { FeedbackInbox: exports.durableObject({ storage: "sqlite" }) },
    env: {
      INBOX: bindings.durableObject({ worker: name, exportName: "FeedbackInbox" }),
      GITHUB_ISSUES_TOKEN: bindings.secret(),
      SITE_ORIGIN: bindings.text("https://portage.rikard.dev")
    }
  }
});
