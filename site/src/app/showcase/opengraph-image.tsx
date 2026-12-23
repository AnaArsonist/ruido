import { createImage } from "@/og/image";

const image = createImage({ title: "Showcase" });

export const { alt, size, contentType } = image;
export default image.render;
