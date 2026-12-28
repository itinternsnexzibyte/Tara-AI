export interface BuilderLogo {
  /** The name of the picture in the website's /images/builders folder. */
  file: string;
  width: number;
  height: number;
  /** Has white lettering, so it only shows on a dark background. */
  dark?: boolean;
}
export interface Builder {
  slug: string;
  name: string;
  logo?: BuilderLogo;
}

/**
 * Builders whose projects we show, with the logo each uses. A joint venture shows one partner's logo. `also` holds other spellings
 * found in the project records. A builder missing from this list still gets a page, with its name in place of a logo.
 */
const KNOWN: Array<Builder & { also?: string[] }> = [
  { slug: "alekhya-homes", name: "Alekhya Homes", logo: { file: "alekhya-homes", width: 440, height: 70 } },
  { slug: "avr-group", name: "AVR Group", logo: { file: "avr-group", width: 212, height: 60 } },
  { slug: "brigade", name: "Brigade Group", also: ["Brigade Enterprises Limited"], logo: { file: "brigade", width: 192, height: 200 } },
  { slug: "candeur", name: "Candeur Constructions", logo: { file: "candeur", width: 283, height: 71, dark: true } },
  { slug: "cybercity", name: "Cybercity Builders & Developers", also: ["Cybercity Builders and Developers Pvt. Ltd."], logo: { file: "cybercity", width: 321, height: 200, dark: true } },
  { slug: "de-blueoak-p-mangatram", name: "De Blueoak & P Mangatram", also: ["De Blueoak and P Mangatram Properties LLP"], logo: { file: "p-mangatram", width: 186, height: 39 } },
  { slug: "dsr-builders", name: "DSR Builders & Developers", also: ["DSR Builders and Developers"], logo: { file: "dsr-builders", width: 352, height: 200, dark: true } },
  { slug: "dsr-infra-projects", name: "DSR Infra Projects", logo: { file: "dsr-infra", width: 312, height: 137 } },
  { slug: "e-infra-pvr", name: "E-Infra & PVR", also: ["Einfra & PVR"], logo: { file: "e-infra", width: 200, height: 200 } },
  { slug: "ghr-lakshmi-urbanblocks", name: "GHR Lakshmi Urbanblocks Infra", also: ["GHR LAKSHMI URBANBLOCKS INFRA LLP"], logo: { file: "ghr", width: 440, height: 104 } },
  { slug: "globus", name: "Globus Developers", also: ["Globus"], logo: { file: "globus", width: 440, height: 145, dark: true } },
  { slug: "godrej-properties", name: "Godrej Properties", logo: { file: "godrej", width: 440, height: 90 } },
  { slug: "hallmark-builders", name: "Hallmark Builders", logo: { file: "hallmark", width: 307, height: 200 } },
  { slug: "jayabheri-group", name: "Jayabheri Group", logo: { file: "jayabheri", width: 324, height: 35, dark: true } },
  { slug: "kurra-infra", name: "Kurra Infra", logo: { file: "kurra", width: 347, height: 200, dark: true } },
  { slug: "lansum", name: "Lansum Properties", also: ["Lansum Endpoint Developers"], logo: { file: "lansum", width: 440, height: 70 } },
  { slug: "lumbini-constructions", name: "Lumbini Constructions", logo: { file: "lumbini", width: 177, height: 49 } },
  { slug: "meenakshi-infrastructures", name: "Meenakshi Infrastructures", logo: { file: "meenakshi", width: 213, height: 41 } },
  { slug: "msn-realty", name: "MSN Realty", also: ["MSN Reality"], logo: { file: "msn", width: 178, height: 88 } },
  { slug: "my-home-constructions", name: "My Home Constructions", logo: { file: "my-home", width: 379, height: 200, dark: true } },
  { slug: "myscape-properties", name: "Myscape Properties", logo: { file: "myscape", width: 440, height: 91, dark: true } },
  { slug: "navanaami-projects", name: "Navanaami Projects", logo: { file: "navanaami", width: 440, height: 165 } },
  { slug: "ncc-urban", name: "NCC Urban", also: ["NCC Constructions"], logo: { file: "ncc", width: 105, height: 73 } },
  { slug: "pavani-infra", name: "Pavani Infra", logo: { file: "pavani", width: 221, height: 200, dark: true } },
  { slug: "pooja-crafted-homes", name: "Pooja Crafted Homes", logo: { file: "pooja", width: 440, height: 121 } },
  { slug: "poulomi-estates", name: "Poulomi Estates", logo: { file: "poulomi", width: 108, height: 200, dark: true } },
  { slug: "prestige-group", name: "Prestige Group", logo: { file: "prestige", width: 163, height: 200 } },
  { slug: "r-one-group", name: "R One Group", logo: { file: "r-one", width: 440, height: 74 } },
  { slug: "raghava-projects", name: "Raghava Projects", logo: { file: "raghava", width: 107, height: 64 } },
  { slug: "raghuram-pradeep-constructions", name: "Raghuram & Pradeep Constructions", logo: { file: "raghuram", width: 256, height: 69 } },
  { slug: "raichandani-group", name: "Raichandani Group", logo: { file: "raichandani", width: 440, height: 103 } },
  { slug: "rajapushpa-properties", name: "Rajapushpa Properties", logo: { file: "rajapushpa", width: 278, height: 200, dark: true } },
  { slug: "ramky-estates", name: "Ramky Estates", logo: { file: "ramky", width: 340, height: 200 } },
  { slug: "sas-infra", name: "SAS Infra", logo: { file: "sas", width: 359, height: 200 } },
  { slug: "sattva", name: "Sattva Group", also: ["Sattva"], logo: { file: "sattva", width: 158, height: 85, dark: true } },
  { slug: "simchah-estates", name: "Simchah Estates", logo: { file: "simchah", width: 240, height: 200, dark: true } },
  { slug: "sree-varaaha", name: "Sree Varaaha Group", also: ["Sree Varaha"], logo: { file: "sree-varaaha", width: 299, height: 200, dark: true } },
  { slug: "sri-aditya-homes", name: "Sri Aditya Homes", logo: { file: "sri-aditya", width: 209, height: 119, dark: true } },
  { slug: "sri-sreenivasa-infra", name: "Sri Sreenivasa Infra (SSI)", also: ["Sri Sreeninvasa Infra (SSI)"], logo: { file: "ssi", width: 440, height: 165 } },
  { slug: "srr-estates", name: "SRR Estates", logo: { file: "srr", width: 156, height: 79 } },
  { slug: "sukhii-group", name: "Sukhii Group", logo: { file: "sukhii", width: 399, height: 99 } },
  { slug: "sumadhura", name: "Sumadhura Group", also: ["Sumadhura", "Sumadhura Infracon Pvt Ltd"], logo: { file: "sumadhura", width: 281, height: 67, dark: true } },
  { slug: "sunshine-infra", name: "Sunshine Infra", logo: { file: "sunshine", width: 217, height: 57 } },
  { slug: "trendset-developers", name: "Trendset Developers", logo: { file: "trendset", width: 169, height: 122 } },
  { slug: "vamsiram-builders", name: "Vamsiram Builders", logo: { file: "vamsiram", width: 200, height: 200 } },
  { slug: "vasavi-group", name: "Vasavi Group", logo: { file: "vasavi", width: 153, height: 200 } },
  { slug: "verma-steels", name: "Verma Steels" },
  { slug: "western-constructions", name: "Western Constructions", logo: { file: "western", width: 440, height: 108 } },
];

const key = (name: string) => name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const BY_NAME = new Map(KNOWN.flatMap(({ also = [], ...builder }) => [builder.name, ...also].map((name) => [key(name), builder] as const)));

/** The builder behind the developer name on a project, or nothing when the project names none. */
export function builderFor(developer: string | null | undefined): Builder | null {
  const name = developer?.trim() ?? "";
  if (!key(name)) return null;
  return BY_NAME.get(key(name)) ?? { slug: key(name).replace(/ /g, "-"), name };
}

export const builderUrl = (builder: Builder) => `/builders/${builder.slug}`;

/** Every builder that has a project, in alphabetical order, with those projects. */
export function groupByBuilder<P extends { developer: string | null }>(projects: P[]): Array<{ builder: Builder; projects: P[] }> {
  const groups = new Map<string, { builder: Builder; projects: P[] }>();
  for (const project of projects) {
    const builder = builderFor(project.developer);
    if (!builder) continue;
    const group = groups.get(builder.slug);
    if (group) group.projects.push(project);
    else groups.set(builder.slug, { builder, projects: [project] });
  }
  return [...groups.values()].sort((a, b) => a.builder.name.localeCompare(b.builder.name, "en"));
}

export const projectCount = (n: number) => `${n} ${n === 1 ? "project" : "projects"}`;

export function builderSeo(builder: Builder, projects: Array<{ name: string; location: { name: string } }>) {
  const areas = [...new Set(projects.map((p) => p.location.name))];
  return {
    title: `${builder.name} projects in Hyderabad`,
    description: `${projectCount(projects.length)} by ${builder.name} in ${areas.slice(0, 3).join(", ")}: ${projects.slice(0, 4).map((p) => p.name).join(", ")}${projects.length > 4 ? " and more" : ""}.`,
  };
}
