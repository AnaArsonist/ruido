import { docsImage } from "@/surfaces/docs/og";

const image = docsImage("/docs/effects");

export const { alt, size, contentType } = image;
export default image.render;
