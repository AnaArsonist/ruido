import { docsImage } from "@/surfaces/docs/og";

const image = docsImage("/docs/themes");

export const { alt, size, contentType } = image;
export default image.render;
