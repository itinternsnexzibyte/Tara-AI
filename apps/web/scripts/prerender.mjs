import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "../dist");
const indexPath = path.join(distDir, "index.html");

if (!fs.existsSync(indexPath)) {
  console.warn("[prerender] dist/index.html not found; skipping.");
  process.exit(0);
}

const template = fs.readFileSync(indexPath, "utf8");

const routes = [
  {
    path: "/tara-ai",
    title: "Tara AI, the assistant behind The Hyderabad Properties",
    description:
      "Tara AI answers property questions in English and Telugu and helps the sales team follow up on every enquiry.",
  },
  {
    path: "/properties",
    title: "Properties for sale in Hyderabad | The Hyderabad Properties",
    description:
      "Homes, plots and commercial property across Hyderabad. Filter by area, price and size, compare details and book a visit.",
  },
  {
    path: "/projects",
    title: "Property Listings | The Hyderabad Properties",
    description:
      "Browse residential plots, apartments, villas, and commercial spaces across Hyderabad with live inventory and pricing.",
  },
  {
    path: "/submit-your-property",
    title: "Submit your property | The Hyderabad Properties",
    description:
      "Sell or rent out your property in Hyderabad. Send the details and photos, and our team checks them with you before publishing.",
  },
  {
    path: "/post-your-requirement",
    title: "Post your requirement | The Hyderabad Properties",
    description:
      "Tell us the kind of property, area and budget you have in mind, and an advisor will look for it in Hyderabad.",
  },
  {
    path: "/about",
    title: "About us | The Hyderabad Properties",
    description:
      "The Hyderabad Properties is a real estate advisory in Madhapur that helps people buy, sell and rent property across Hyderabad.",
  },
  {
    path: "/contact",
    title: "Contact us | The Hyderabad Properties",
    description:
      "Call, message or visit The Hyderabad Properties in Madhapur, or send an enquiry and book a site visit.",
  },
  {
    path: "/news",
    title: "News and market insights | The Hyderabad Properties",
    description: "Notes on buying, selling and living in Hyderabad from The Hyderabad Properties.",
  },
  {
    path: "/faqs",
    title: "Common questions | The Hyderabad Properties",
    description: "Answers about buying, renting and selling property in Hyderabad with The Hyderabad Properties.",
  },
  {
    path: "/privacy",
    title: "Privacy policy | The Hyderabad Properties",
    description: "What The Hyderabad Properties does with your details, and your rights.",
  },
  {
    path: "/terms",
    title: "Terms and conditions | The Hyderabad Properties",
    description: "The terms for using The Hyderabad Properties website.",
  },
];

function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

for (const route of routes) {
  const html = template
    .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(route.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/is,
      `<meta name="description" content="${escapeHtml(route.description)}" />`
    )
    .replace(
      "</head>",
      `  <meta property="og:title" content="${escapeHtml(route.title)}" />\n    <meta property="og:description" content="${escapeHtml(route.description)}" />\n    <link rel="canonical" href="${route.path}" />\n  </head>`
    );

  const outDir = path.join(distDir, route.path.replace(/^\//, ""));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
}

console.log(`[prerender] Generated SEO HTML for ${routes.length} public routes.`);
