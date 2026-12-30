import { agentside } from "@usenotra/agentside";
import { PAGES } from "./markdown";
import { SITE_URL } from "./site";

export const twins = agentside({ routes: PAGES, siteUrl: SITE_URL, normalize: false });
