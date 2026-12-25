import { registerHooks } from "node:module";

import { resolve } from "./alias-loader.mts";

registerHooks({ resolve });
