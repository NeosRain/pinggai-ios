import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import { JSON_JS_MAP, parseJson } from "@dcloudio/uni-cli-shared";
import { h5Config } from "./scripts/h5-config.mjs";

const router = h5Config(process.env);

export default defineConfig({
  ...(router.base && { base: router.base }),
  plugins: [
    router.mode && {
      name: "ios-h5-router",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/" + JSON_JS_MAP["manifest.json"])) return;
        const manifest = parseJson(code, false, id);
        manifest.h5.router = router;
        return JSON.stringify(manifest);
      },
    },
    uni(),
  ],
});
