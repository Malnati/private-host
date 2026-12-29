import { env } from "cloudflare:workers";
import page from "./index.html";
import { createHandler } from "./handler.js";

export default { fetch: createHandler(page, env.ACCESS_AUD) };
