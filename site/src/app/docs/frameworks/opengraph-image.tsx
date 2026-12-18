import { docsImage } from "@/surfaces/docs/og";

const image = docsImage("/docs/frameworks");

export const { alt, size, contentType } = image;
export default image.render;
