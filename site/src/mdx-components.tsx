import type { MDXComponents } from "mdx/types";
import Image from "next/image";
import Link from "next/link";
import React, { type ReactNode } from "react";
import { CodeBlock } from "@/components/code/code-block";
import { Squiggle } from "@/components/ui/squiggle";
import { ICONS } from "@/content/frameworks";

const text = (node: ReactNode): string => {
  if (typeof node === "string" || typeof node === "number") return `${node}`;
  if (Array.isArray(node)) return node.map(text).join("");
  if (React.isValidElement<{ children?: ReactNode }>(node)) return text(node.props.children);
  return "";
};

const slug = (node: ReactNode) =>
  text(node)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const ICON_BY_NAME = new Map(Object.entries(ICONS).map(([name, icon]) => [name.toLowerCase(), icon]));

const heading = (Tag: "h2" | "h3") => {
  const Heading = ({ children }: { children?: ReactNode }) => {
    const id = slug(children);
    const icon = ICON_BY_NAME.get(text(children).trim().toLowerCase());
    return (
      <Tag id={id}>
        <a href={`#${id}`} className={icon ? "with-icon" : undefined}>
          {icon ? <Image src={icon.src} width={icon.width} height={icon.height} alt="" /> : null}
          {children}
        </a>
      </Tag>
    );
  };
  Heading.displayName = Tag;
  return Heading;
};

const components: MDXComponents = {
  pre: ({ children }) => <CodeBlock code={text(children).replace(/\n$/, "")} />,
  h2: heading("h2"),
  h3: heading("h3"),
  a: ({ href = "", children }) => {
    const icon = href.startsWith("/docs/frameworks#") ? ICON_BY_NAME.get(text(children).toLowerCase()) : undefined;
    return href.startsWith("/") ? (
      <Link href={href} className={icon ? "framework-link" : undefined}>
        <Squiggle>
          {icon && <Image {...icon} alt="" />}
          {children}
        </Squiggle>
      </Link>
    ) : (
      <a href={href} target="_blank" rel="noreferrer">
        <Squiggle>{children}</Squiggle>
      </a>
    );
  },
};

export function useMDXComponents(): MDXComponents {
  return components;
}
