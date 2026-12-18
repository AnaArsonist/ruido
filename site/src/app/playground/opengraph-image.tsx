import { createImage } from "@/og/image";

const image = createImage({ title: "Playground" });

export const { alt, size, contentType } = image;
export default image.render;
