export const everpeaceLogoPath = "/everpeace.svg";

// The jade star and gold frame come from Everpeace's terminal banner.
export const everpeaceLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="2" y="2" width="44" height="44" rx="12" fill="#173533"/>
  <rect x="6" y="6" width="36" height="36" rx="8" fill="none" stroke="#d4af37" stroke-width="2"/>
  <path d="M24 10c1.5 9 5 12.5 14 14-9 1.5-12.5 5-14 14-1.5-9-5-12.5-14-14 9-1.5 12.5-5 14-14Z" fill="#4ec9b0"/>
</svg>`;

const officialMark = "function OfficialBrandMark({size}){return(0,react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.FishLogo,{size})}";
const officialName = "function OfficialBrandName(){return(0,react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.BrandWordmark,{includeMark:false})}";
const whaleSlot = "ctx.slots.inject(`conversation.hero.frame`,()=>ctx.slots.register({name:`conversation.hero.frame`,id:`pixel-whale`},PixelWhale));";
const upstreamNotice = "ctx.slots.inject(`settings.onboarding`,()=>ctx.slots.register({name:`settings.onboarding`,id:`welcome-notice`,order:-100,inject:welcomeInjected},WelcomeNotice));";
const heroMark = "renderSlot(`conversation.hero.brand.mark`,{size:34,className:HeroShell_module_css_default.fish},{fallback:(0,react_jsx_runtime.jsx)(HeroFish,{hovering})})";
const heroPreview = ",headline===void 0&&(0,react_jsx_runtime.jsx)(`span`,{className:HeroShell_module_css_default.previewBadge,children:t(`hero.preview`)})";
const imageProps = `src:${JSON.stringify(everpeaceLogoPath)},alt:\`\``;

export function rebrandHarnessAsset(path: string, content: Uint8Array): Uint8Array | undefined {
  if (/^\/(?:apple-touch-icon|icon-192|icon-512|icon-maskable-512)\.png$|^\/favicon(?:-dark)?\.svg$/u.test(path)) return undefined;
  if (path === "/") {
    const html = Buffer.from(content).toString("utf8")
      .replaceAll(/\s*<link rel="(?:icon|apple-touch-icon)"[^>]*>/gu, "")
      .replace('name="apple-mobile-web-app-title" content="DSH"', 'name="apple-mobile-web-app-title" content="Everpeace"')
      .replace(/<title>[^<]*<\/title>/u, `<title>Everpeace</title>\n    <link rel="icon" href="${everpeaceLogoPath}">`);
    return Buffer.from(html);
  }
  if (path === "/manifest.webmanifest") {
    const manifest = JSON.parse(Buffer.from(content).toString("utf8")) as Record<string, unknown>;
    return Buffer.from(JSON.stringify({ ...manifest, name: "Everpeace", short_name: "Everpeace", icons: [
      { src: everpeaceLogoPath, sizes: "any", type: "image/svg+xml", purpose: "any" },
    ] }));
  }
  if (path === "/harness-plugins.js" || /\/dsh-client-ui-(?:brand-official|conversation|layout|sidebar|settings-models)\/client\.js$/u.test(path)) {
    const source = Buffer.from(content).toString("utf8")
      .replace(officialMark, `function OfficialBrandMark({size}){return(0,react_jsx_runtime.jsx)(\`img\`,{${imageProps},width:size,height:size})}`)
      .replace(officialName, "function OfficialBrandName(){return `Everpeace`}")
      .replace(whaleSlot, "")
      .replace(upstreamNotice, "")
      .replace(heroMark, `(0,react_jsx_runtime.jsx)(\`img\`,{${imageProps},width:34,height:34})`)
      .replace("headline??t(`hero.headline`)", "headline??`Everpeace`")
      .replace(heroPreview, "")
      .replaceAll("_deepseek_ai_dsh_client_ui_primitives.FishLogo,{size:24}", `\`img\`,{${imageProps},width:24,height:24}`)
      .replaceAll("t(`brand.localBuild`)", "`Everpeace`")
      .replace("const productTitle=`DeepSeek Harness`", "const productTitle=`Everpeace`");
    return Buffer.from(source);
  }
  return content;
}
