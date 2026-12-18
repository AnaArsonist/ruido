import { docsImage } from "@/surfaces/docs/og";

const image = docsImage("/docs/cues");

export const { alt, size, contentType } = image;
export default image.render;
