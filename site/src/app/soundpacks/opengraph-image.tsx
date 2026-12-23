import { createImage } from "@/og/image";

const image = createImage({ title: "Soundpacks" });

export const { alt, size, contentType } = image;
export default image.render;
