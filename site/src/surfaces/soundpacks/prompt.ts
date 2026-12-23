export function agentPrompt(name: string, source: string): string {
  return `Add the "${name}" soundpack to this project. It is a theme for ruido (@anaarsonist/ruido), which plays interface sounds synthesized live with Web Audio. Docs: https://ruido.ana.sh/docs

1. If @anaarsonist/ruido is not installed, install it with this project's package manager.
2. Save the code below as ${name}.ts next to the app's other source files. Keep the values as they are: every cue is matched in loudness to ruido's built-in themes.
3. Set it as the theme once at startup: import { setTheme } from "@anaarsonist/ruido" and call setTheme(${name}).
4. If ruido is not wired in yet, call bind() once at the root (useBind() in React) and mark controls with data-ruido. Play results such as success and error from the code that knows the result, not on the click.
5. Typecheck, then tell me where the theme is set and which controls play a sound.

If the ruido skill is installed, follow it. To install it: npx skills add AnaArsonist/ruido

\`\`\`ts
${source.trim()}
\`\`\`
`;
}
