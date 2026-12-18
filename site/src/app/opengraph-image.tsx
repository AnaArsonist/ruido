import { createImage } from "@/og/image";

const image = createImage();

export const { alt, size, contentType } = image;
export default image.render;
