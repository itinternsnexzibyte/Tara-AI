import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import argon2 from "argon2";
import { PrismaClient } from "@prisma/client";
import { lakhsToPaise } from "@tara/shared";
import { seedListings } from "./listings.seed.js";

// Load root .env if present
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, "../../../.env");
if (fs.existsSync(rootEnv)) {
  for (const line of fs.readFileSync(rootEnv, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const eq = t.indexOf("=");
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

const prisma = new PrismaClient();

async function main() {
  console.log("[seed] Seeding fictional development data for Tara Homes & Tara CRM...");

  // 1. Users (Requested Sample Accounts + RBAC test accounts)
  const sampleAdminHash = await argon2.hash("Admin@1234");
  const sampleManagerHash = await argon2.hash("Manager@1234");
  const sampleExecHash = await argon2.hash("Executive@1234");

  await prisma.user.upsert({
    where: { email: "admin.tara@gmail.com" },
    update: { passwordHash: sampleAdminHash, role: "ADMIN", active: true },
    create: {
      email: "admin.tara@gmail.com",
      name: "Tara Admin",
      phone: "+919000020001",
      passwordHash: sampleAdminHash,
      role: "ADMIN",
    },
  });

  const sampleManager = await prisma.user.upsert({
    where: { email: "manager.tara@gmail.com" },
    update: { passwordHash: sampleManagerHash, role: "MANAGER", active: true },
    create: {
      email: "manager.tara@gmail.com",
      name: "Tara Sales Manager",
      phone: "+919000020002",
      passwordHash: sampleManagerHash,
      role: "MANAGER",
    },
  });

  const sampleExec = await prisma.user.upsert({
    where: { email: "executive.tara@gmail.com" },
    update: {
      passwordHash: sampleExecHash,
      role: "EXECUTIVE",
      managerId: sampleManager.id,
      active: true,
    },
    create: {
      email: "executive.tara@gmail.com",
      name: "Tara Executive",
      phone: "+919000020003",
      passwordHash: sampleExecHash,
      role: "EXECUTIVE",
      managerId: sampleManager.id,
    },
  });

  // Legacy RBAC test users (used by automated Vitest ownership isolation tests)
  const adminHash = await argon2.hash("Admin@12345");
  const managerHash = await argon2.hash("Manager@12345");
  const execHash = await argon2.hash("Exec@12345");

  const admin = await prisma.user.upsert({
    where: { email: "admin@tarahomes.in" },
    update: {},
    create: {
      email: "admin@tarahomes.in",
      name: "Ananya Rao",
      phone: "+919000010001",
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: "manager@tarahomes.in" },
    update: {},
    create: {
      email: "manager@tarahomes.in",
      name: "Vikram Deshmukh",
      phone: "+919000010002",
      passwordHash: managerHash,
      role: "MANAGER",
    },
  });

  const exec1 = await prisma.user.upsert({
    where: { email: "priya@tarahomes.in" },
    update: { managerId: sampleManager.id },
    create: {
      email: "priya@tarahomes.in",
      name: "Priya Nair",
      phone: "+919000010003",
      passwordHash: execHash,
      role: "EXECUTIVE",
      managerId: sampleManager.id,
    },
  });

  const exec2 = await prisma.user.upsert({
    where: { email: "karthik@tarahomes.in" },
    update: { managerId: manager.id },
    create: {
      email: "karthik@tarahomes.in",
      name: "Karthik Varma",
      phone: "+919000010004",
      passwordHash: execHash,
      role: "EXECUTIVE",
      managerId: manager.id,
    },
  });

  // 2. Locations (Hyderabad high-growth real estate corridors)
  const locationNames = [
    "Narapally",
    "Ghatkesar",
    "Kompally",
    "Uppal",
    "Shamshabad",
    "Miyapur",
    "Kokapet",
    "Tellapur",
  ];
  const locations: Record<string, string> = {};
  for (const name of locationNames) {
    const loc = await prisma.location.upsert({
      where: { name },
      update: {},
      create: { name, city: "Hyderabad" },
    });
    locations[name] = loc.id;
  }

  // 3. Projects matching docs/spec.pdf mockups
  const projectsSeed = [
    {
      slug: "lakeview-residency",
      name: "Lakeview Residency",
      locationName: "Narapally",
      address: "Plot 14, Warangal Highway Corridor, Narapally, Hyderabad 500088",
      propertyType: "APARTMENT",
      status: "READY",
      approvals: "HMDA Approved • TS RERA P02200009101",
      description:
        "Thoughtfully planned 2 and 3 BHK lake-facing apartments along the Narapally corridor, with abundant daylight, cross-ventilation, and a calm clubhouse.",
      highlights: [
        "10 mins from Infosys Pocharam SEZ",
        "100% Vaastu-compliant corner layouts",
        "Zero common walls on select 3 BHK residences",
      ],
      amenities: [
        "Clubhouse & Co-working Lounge",
        "Landscaped Central Courtyard",
        "Walking Track & Outdoor Gym",
        "24/7 Power Backup & EV Charging",
        "Children's Play Grove",
        "Rainwater Harvesting",
      ],
      minPricePaise: lakhsToPaise(68),
      maxPricePaise: lakhsToPaise(92),
      minAreaSqft: 1150,
      maxAreaSqft: 1680,
      configurations: "2 and 3 BHK",
      heroTheme: "lakeview",
      units: [
        { number: "A-201", config: "2 BHK", floor: 2, areaSqft: 1150, pricePaise: lakhsToPaise(68), facing: "East", status: "AVAILABLE" },
        { number: "A-404", config: "3 BHK", floor: 4, areaSqft: 1490, pricePaise: lakhsToPaise(80), facing: "East", status: "AVAILABLE" },
        { number: "B-602", config: "3 BHK", floor: 6, areaSqft: 1680, pricePaise: lakhsToPaise(92), facing: "North", status: "RESERVED" },
        { number: "B-301", config: "2 BHK", floor: 3, areaSqft: 1210, pricePaise: lakhsToPaise(71), facing: "North", status: "AVAILABLE" },
      ],
      knowledge: [
        {
          title: "Lakeview Residency Pricing & Configurations",
          category: "PRICING",
          text: "Lakeview Residency offers 2 BHK apartments (1,150 to 1,210 sq ft) starting from ₹68 lakh and 3 BHK apartments (1,490 to 1,680 sq ft) from ₹80 lakh to ₹92 lakh. Registration and GST are as per statutory norms.",
        },
        {
          title: "Approvals & Bank Loans",
          category: "APPROVALS",
          text: "Lakeview Residency is HMDA approved with TS RERA registration P02200009101. Approved for home loans with SBI, HDFC, and ICICI Bank.",
        },
        {
          title: "Location & Connectivity",
          category: "LOCATION",
          text: "Located at Narapally on the Hyderabad–Warangal Highway, 10 minutes from Infosys Pocharam campus, 12 minutes from ORR Exit 9 (Ghatkesar), and 18 minutes from Uppal Metro Station.",
        },
      ],
    },
    {
      slug: "greenfield-plots",
      name: "Greenfield Plots",
      locationName: "Ghatkesar",
      address: "Survey 82, ORR Exit 9 Growth Corridor, Ghatkesar, Hyderabad 501301",
      propertyType: "PLOT",
      status: "READY",
      approvals: "HMDA Final Layout • Clear Title • TS RERA P02200008412",
      description:
        "Clear-title HMDA-approved open residential plots surrounded by avenue plantations, underground utilities, and immediate registration near ORR Exit 9.",
      highlights: [
        "Immediate registration & bank loan eligible",
        "40 ft and 33 ft blacktop internal roads",
        "Compound wall with 24/7 gated security",
      ],
      amenities: [
        "Avenue Plantations",
        "Underground Electricity & Drainage",
        "Overhead Water Tank",
        "Community Park",
        "Gated Entrance Arch",
      ],
      minPricePaise: lakhsToPaise(25),
      maxPricePaise: lakhsToPaise(46),
      minAreaSqft: 1500,
      maxAreaSqft: 2400,
      configurations: "167 to 267 sq yds",
      heroTheme: "greenfield",
      units: [
        { number: "P-12", config: "167 sq yds Plot", floor: 0, areaSqft: 1503, pricePaise: lakhsToPaise(25), facing: "East", status: "AVAILABLE" },
        { number: "P-19", config: "200 sq yds Plot", floor: 0, areaSqft: 1800, pricePaise: lakhsToPaise(30), facing: "North", status: "AVAILABLE" },
        { number: "P-27", config: "267 sq yds Corner Plot", floor: 0, areaSqft: 2403, pricePaise: lakhsToPaise(46), facing: "East-North", status: "AVAILABLE" },
      ],
      knowledge: [
        {
          title: "Greenfield Plots Sizes & Pricing",
          category: "PRICING",
          text: "Greenfield Plots in Ghatkesar offers HMDA-approved open plots from 167 sq yds starting at ₹25 lakh, 200 sq yds at ₹30 lakh, and 267 sq yds corner plots at ₹46 lakh.",
        },
        {
          title: "Approvals & Immediate Registration",
          category: "APPROVALS",
          text: "Greenfield Plots holds HMDA Final Layout approval and TS RERA P02200008412 with 100% clear title and spot registration.",
        },
      ],
    },
    {
      slug: "courtyard-villas",
      name: "Courtyard Villas",
      locationName: "Kompally",
      address: "Greenway Avenue, Kompally, Medchal, Hyderabad 500014",
      propertyType: "VILLA",
      status: "ONGOING",
      approvals: "HMDA Approved • TS RERA P02200009544",
      description:
        "Low-density 4 BHK triplex courtyard villas in Kompally with private garden decks, double-height living rooms, and a serene tree-lined community.",
      highlights: [
        "Only 48 independent triplex villas across 6.5 acres",
        "Private landscaped courtyard in every home",
        "5 mins from Kompally NH-44 & leading international schools",
      ],
      amenities: [
        "12,000 sq ft Clubhouse",
        "Temperature-controlled Pool",
        "Indoor Badminton & Squash",
        "Solar Rooftop Ready",
        "EV Fast-Charging Bays",
      ],
      minPricePaise: lakhsToPaise(140),
      maxPricePaise: lakhsToPaise(185),
      minAreaSqft: 2650,
      maxAreaSqft: 3400,
      configurations: "4 BHK Triplex Villas",
      heroTheme: "courtyard",
      units: [
        { number: "V-04", config: "4 BHK Villa", floor: 0, areaSqft: 2650, pricePaise: lakhsToPaise(140), facing: "East", status: "AVAILABLE" },
        { number: "V-11", config: "4 BHK Villa", floor: 0, areaSqft: 3100, pricePaise: lakhsToPaise(165), facing: "West", status: "AVAILABLE" },
        { number: "V-18", config: "4 BHK Corner Villa", floor: 0, areaSqft: 3400, pricePaise: lakhsToPaise(185), facing: "East", status: "BOOKED" },
      ],
      knowledge: [
        {
          title: "Courtyard Villas Pricing",
          category: "PRICING",
          text: "Courtyard Villas in Kompally offers 4 BHK triplex villas (2,650 to 3,400 sq ft) starting from ₹1.4 crore up to ₹1.85 crore. Possession is scheduled in 10 months.",
        },
      ],
    },
    {
      slug: "orchard-heights",
      name: "Orchard Heights",
      locationName: "Uppal",
      address: "Metro Link Road, Uppal, Hyderabad 500039",
      propertyType: "APARTMENT",
      status: "ONGOING",
      approvals: "GHMC Approved • TS RERA P02400007721",
      description:
        "Smartly sized 2 and 3 BHK family apartments 6 minutes from Uppal Metro Station, balancing urban convenience with quiet green balconies.",
      highlights: [
        "6 mins to Uppal Metro Station",
        "Dedicated work-from-home nook in 3 BHK units",
        "High rental demand & resale liquidity",
      ],
      amenities: ["Rooftop Terrace Lounge", "Fitness Studio", "Multi-purpose Hall", "24/7 Security"],
      minPricePaise: lakhsToPaise(55),
      maxPricePaise: lakhsToPaise(78),
      minAreaSqft: 1080,
      maxAreaSqft: 1520,
      configurations: "2 and 3 BHK",
      heroTheme: "orchard",
      units: [
        { number: "C-105", config: "2 BHK", floor: 1, areaSqft: 1080, pricePaise: lakhsToPaise(55), facing: "East", status: "AVAILABLE" },
        { number: "C-502", config: "3 BHK", floor: 5, areaSqft: 1520, pricePaise: lakhsToPaise(78), facing: "North", status: "AVAILABLE" },
      ],
      knowledge: [
        {
          title: "Orchard Heights Pricing & Metro Access",
          category: "PRICING",
          text: "Orchard Heights in Uppal is GHMC approved with 2 BHK apartments from ₹55 lakh and 3 BHK from ₹78 lakh, just 6 minutes from Uppal Metro.",
        },
      ],
    },
    {
      slug: "sunrise-enclave",
      name: "Sunrise Enclave",
      locationName: "Shamshabad",
      address: "Airport Express Corridor, Shamshabad, Hyderabad 501218",
      propertyType: "PLOT",
      status: "READY",
      approvals: "HMDA Approved • TS RERA P02400008819",
      description:
        "High-appreciation HMDA residential plots 15 minutes from Rajiv Gandhi International Airport, ready for construction or long-term investment.",
      highlights: [
        "15 mins from RGIA Airport",
        "Close to Aero City & Pharma corridor",
        "Clear title with boundary demarcation",
      ],
      amenities: ["Children's Park", "Blacktop Roads", "Street Lighting", "24/7 Security"],
      minPricePaise: lakhsToPaise(32),
      maxPricePaise: lakhsToPaise(54),
      minAreaSqft: 1650,
      maxAreaSqft: 2700,
      configurations: "183 to 300 sq yds",
      heroTheme: "sunrise",
      units: [
        { number: "S-08", config: "183 sq yds Plot", floor: 0, areaSqft: 1650, pricePaise: lakhsToPaise(32), facing: "East", status: "AVAILABLE" },
        { number: "S-14", config: "240 sq yds Plot", floor: 0, areaSqft: 2160, pricePaise: lakhsToPaise(44), facing: "North", status: "AVAILABLE" },
      ],
      knowledge: [
        {
          title: "Sunrise Enclave Shamshabad",
          category: "PRICING",
          text: "Sunrise Enclave offers HMDA-approved open plots near Shamshabad airport starting from ₹32 lakh (183 sq yds).",
        },
      ],
    },
    {
      slug: "cedar-park",
      name: "Cedar Park",
      locationName: "Miyapur",
      address: "Miyapur–Bachupally Link Road, Miyapur, Hyderabad 500049",
      propertyType: "APARTMENT",
      status: "ONGOING",
      approvals: "GHMC Approved • TS RERA P02400009033",
      description:
        "Contemporary 2 and 3 BHK gated community residences in Miyapur with quick connectivity to HITEC City, Miyapur Metro, and top schools.",
      highlights: [
        "20 mins to HITEC City & Financial District",
        "70% open landscaped greens",
        "Solar water heating & EV charging",
      ],
      amenities: ["Swimming Pool", "Clubhouse", "Jogging Trail", "Indoor Games", "Creche"],
      minPricePaise: lakhsToPaise(74),
      maxPricePaise: lakhsToPaise(104),
      minAreaSqft: 1240,
      maxAreaSqft: 1790,
      configurations: "2 and 3 BHK",
      heroTheme: "cedar",
      units: [
        { number: "D-303", config: "2 BHK", floor: 3, areaSqft: 1240, pricePaise: lakhsToPaise(74), facing: "West", status: "AVAILABLE" },
        { number: "D-704", config: "3 BHK", floor: 7, areaSqft: 1790, pricePaise: lakhsToPaise(104), facing: "East", status: "AVAILABLE" },
      ],
      knowledge: [
        {
          title: "Cedar Park Miyapur Details",
          category: "PRICING",
          text: "Cedar Park in Miyapur offers GHMC-approved 2 BHK apartments from ₹74 lakh and 3 BHK apartments up to ₹1.04 crore, 20 minutes from HITEC City.",
        },
      ],
    },
    {
      slug: "kokapet-sky-residences",
      name: "Kokapet Sky Residences",
      locationName: "Kokapet",
      address: "Neopolis Financial District Link, Kokapet, Hyderabad 500075",
      propertyType: "APARTMENT",
      status: "ONGOING",
      approvals: "HMDA High-Rise Approved • TS RERA P02400009912",
      description:
        "Signature 3 and 4 BHK sky-deck residences overlooking the Financial District skyline with triple-height arrival lobbies and an infinity rooftop promenade.",
      highlights: [
        "5 mins from Neopolis SEZ & Financial District",
        "Private elevator foyers & 11 ft ceiling heights",
        "IGBC Gold pre-certified green architecture",
      ],
      amenities: [
        "Infinity Sky Pool",
        "Private Screening Room",
        "Executive Business Lounge",
        "EV Supercharging Bays",
        "Padel & Tennis Courts",
      ],
      minPricePaise: lakhsToPaise(145),
      maxPricePaise: lakhsToPaise(195),
      minAreaSqft: 2150,
      maxAreaSqft: 3050,
      configurations: "3 and 4 BHK Sky Residences",
      heroTheme: "courtyard",
      units: [
        { number: "K-1402", config: "3 BHK Sky", floor: 14, areaSqft: 2150, pricePaise: lakhsToPaise(145), facing: "East", status: "AVAILABLE" },
        { number: "K-2201", config: "4 BHK Corner", floor: 22, areaSqft: 3050, pricePaise: lakhsToPaise(195), facing: "North-East", status: "AVAILABLE" },
      ],
      knowledge: [
        {
          title: "Kokapet Sky Residences Pricing & Neopolis Access",
          category: "PRICING",
          text: "Kokapet Sky Residences offers 3 BHK sky residences (2,150 sq ft) from ₹1.45 crore and 4 BHK corner residences (3,050 sq ft) at ₹1.95 crore, 5 minutes from Financial District.",
        },
      ],
    },
    {
      slug: "tellapur-garden-villas",
      name: "Tellapur Garden Villas",
      locationName: "Tellapur",
      address: "ORR Exit 2 Growth Corridor, Tellapur, Hyderabad 502032",
      propertyType: "VILLA",
      status: "READY",
      approvals: "HMDA Final Approved • TS RERA P01100008941",
      description:
        "Ready-to-move 4 BHK contemporary garden villas in West Hyderabad's greenest gated enclave, 12 minutes from Gachibowli and Wipro Circle.",
      highlights: [
        "12 mins to Gachibowli & Wipro Circle",
        "Ready for immediate interior handover",
        "2.5-acre botanical park & organic orchard",
      ],
      amenities: [
        "Clubhouse & Spa",
        "Heated Lap Pool",
        "Amphitheatre",
        "Kids Montessori Zone",
        "24/7 Tiered Security",
      ],
      minPricePaise: lakhsToPaise(160),
      maxPricePaise: lakhsToPaise(205),
      minAreaSqft: 2950,
      maxAreaSqft: 3550,
      configurations: "4 BHK Garden Villas",
      heroTheme: "orchard",
      units: [
        { number: "T-09", config: "4 BHK Villa", floor: 0, areaSqft: 2950, pricePaise: lakhsToPaise(160), facing: "East", status: "AVAILABLE" },
        { number: "T-21", config: "4 BHK Park Villa", floor: 0, areaSqft: 3550, pricePaise: lakhsToPaise(205), facing: "North", status: "AVAILABLE" },
      ],
      knowledge: [
        {
          title: "Tellapur Garden Villas Pricing",
          category: "PRICING",
          text: "Tellapur Garden Villas offers ready-to-move HMDA-approved 4 BHK villas starting at ₹1.6 crore (2,950 sq ft) up to ₹2.05 crore (3,550 sq ft), 12 minutes from Gachibowli.",
        },
      ],
    },
  ];

  const projectBySlug: Record<string, string> = {};
  for (const p of projectsSeed) {
    const project = await prisma.project.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        name: p.name,
        locationId: locations[p.locationName]!,
        address: p.address,
        propertyType: p.propertyType,
        status: p.status,
        approvals: p.approvals,
        description: p.description,
        highlightsJson: JSON.stringify(p.highlights),
        amenitiesJson: JSON.stringify(p.amenities),
        minPricePaise: p.minPricePaise,
        maxPricePaise: p.maxPricePaise,
        minAreaSqft: p.minAreaSqft,
        maxAreaSqft: p.maxAreaSqft,
        configurations: p.configurations,
        heroTheme: p.heroTheme,
      },
    });
    projectBySlug[p.slug] = project.id;

    for (const u of p.units) {
      await prisma.unit.upsert({
        where: { projectId_number: { projectId: project.id, number: u.number } },
        update: {},
        create: {
          projectId: project.id,
          number: u.number,
          config: u.config,
          floor: u.floor,
          areaSqft: u.areaSqft,
          pricePaise: u.pricePaise,
          facing: u.facing,
          status: u.status,
        },
      });
    }

    const existingChunks = await prisma.knowledgeChunk.count({ where: { projectId: project.id } });
    if (existingChunks === 0) {
      for (const k of p.knowledge) {
        await prisma.knowledgeChunk.create({
          data: {
            projectId: project.id,
            title: k.title,
            category: k.category,
            text: k.text,
            approved: true,
            version: 1,
          },
        });
      }
    }
  }

  await seedListings(prisma, locations);

  // 4. Fictional CRM Leads across pipeline stages (matching mockups)
  const existingLeadCount = await prisma.lead.count();
  if (existingLeadCount === 0) {
    const leadsSeed = [
      {
        name: "Ravi Kumar",
        phone: "+919848011001",
        email: "ravi.kumar.demo@example.com",
        source: "WEBSITE",
        stage: "QUALIFIED",
        score: 85,
        scoreReason: "Budget ₹80L fits Lakeview 3 BHK (+30), Narapally match (+20), 2 months timeline (+30)",
        projectSlug: "lakeview-residency",
        preferredLocation: "Narapally",
        propertyType: "APARTMENT",
        configuration: "3 BHK",
        budgetText: "₹80 lakh",
        timeline: "2 months",
        aiSummary: "Looking for an east-facing 3 BHK near Narapally around ₹80 lakh, ready to visit this Saturday.",
        ownerId: exec1.id,
        daysAgo: 2,
      },
      {
        name: "Sana Begum",
        phone: "+919848011002",
        email: "sana.begum.demo@example.com",
        source: "META_ADS",
        stage: "VISIT_SCHEDULED",
        score: 75,
        scoreReason: "Budget ₹30L fits Greenfield Plots (+30), Ghatkesar plot (+20), Visit booked (+20)",
        projectSlug: "greenfield-plots",
        preferredLocation: "Ghatkesar",
        propertyType: "PLOT",
        configuration: "Open plot",
        budgetText: "₹30 lakh",
        timeline: "1–3 months",
        aiSummary: "Interested in HMDA-approved 200 sq yd open plot in Ghatkesar. Confirmed weekend visit.",
        ownerId: exec1.id,
        daysAgo: 3,
      },
      {
        name: "Kiran Reddy",
        phone: "+919848011003",
        email: "kiran.reddy.demo@example.com",
        source: "WHATSAPP",
        stage: "QUALIFIED",
        score: 80,
        scoreReason: "Budget ₹1.5 Cr fits Courtyard Villas (+30), Kompally villa (+20), 3 months (+30)",
        projectSlug: "courtyard-villas",
        preferredLocation: "Kompally",
        propertyType: "VILLA",
        configuration: "4 BHK Villa",
        budgetText: "₹1.5 crore",
        timeline: "Within 3 months",
        aiSummary: "Comparing gated 4 BHK villas in Kompally; asked for floor plan and clubhouse walkthrough.",
        ownerId: exec2.id,
        daysAgo: 4,
      },
      {
        name: "Meena Sharma",
        phone: "+919848011004",
        email: "meena.sharma.demo@example.com",
        source: "META_ADS",
        stage: "CONTACTED",
        score: 55,
        scoreReason: "Budget ₹30L (+30), Ghatkesar plot (+20)",
        projectSlug: "greenfield-plots",
        preferredLocation: "Ghatkesar",
        propertyType: "PLOT",
        configuration: "Plot",
        budgetText: "₹30 lakh",
        timeline: "3–6 months",
        aiSummary: "Requested HMDA layout brochure on WhatsApp; prefers afternoon callback.",
        ownerId: exec1.id,
        daysAgo: 6,
      },
      {
        name: "Arjun Rao",
        phone: "+919848011005",
        email: "arjun.rao.demo@example.com",
        source: "WEBSITE",
        stage: "CONTACTED",
        score: 35,
        scoreReason: "Kompally villa match (+20), exploring options",
        projectSlug: "courtyard-villas",
        preferredLocation: "Kompally",
        propertyType: "VILLA",
        configuration: "4 BHK Villa",
        budgetText: "₹1.5 crore",
        timeline: "6+ months",
        aiSummary: "Early research stage for family relocation next year.",
        ownerId: exec2.id,
        daysAgo: 8,
      },
      {
        name: "Farah Siddiqui",
        phone: "+919848011006",
        email: "farah.s.demo@example.com",
        source: "WHATSAPP",
        stage: "NEW",
        score: 70,
        scoreReason: "Budget ₹80L (+30), Narapally 3 BHK (+20), Immediate (+20)",
        projectSlug: "lakeview-residency",
        preferredLocation: "Narapally",
        propertyType: "APARTMENT",
        configuration: "3 BHK",
        budgetText: "₹80 lakh",
        timeline: "Within 2 months",
        aiSummary: "Enquired in English & Telugu about ready-to-move 3 BHK flats near Pocharam.",
        ownerId: exec1.id,
        daysAgo: 1,
      },
      {
        name: "Vijay Prasad",
        phone: "+919848011007",
        email: "vijay.p.demo@example.com",
        source: "IMPORT",
        stage: "NEW",
        score: 45,
        scoreReason: "Budget fit (+30), Miyapur location (+15)",
        projectSlug: "cedar-park",
        preferredLocation: "Miyapur",
        propertyType: "APARTMENT",
        configuration: "2 BHK",
        budgetText: "₹74 lakh",
        timeline: "3–6 months",
        aiSummary: "Imported from weekend property expo list; consent verified.",
        ownerId: exec2.id,
        daysAgo: 11,
      },
      {
        name: "Latha Devi",
        phone: "+919848011008",
        email: "latha.devi.demo@example.com",
        source: "WEBSITE",
        stage: "CONVERTED",
        score: 95,
        scoreReason: "Booked unit A-201 after site visit",
        projectSlug: "lakeview-residency",
        preferredLocation: "Narapally",
        propertyType: "APARTMENT",
        configuration: "2 BHK",
        budgetText: "₹68 lakh",
        timeline: "Immediate",
        aiSummary: "Completed family site visit and paid booking advance.",
        ownerId: exec1.id,
        daysAgo: 16,
      },
      {
        name: "Suresh Babu",
        phone: "+919848011009",
        email: "suresh.babu.demo@example.com",
        source: "META_ADS",
        stage: "VISIT_SCHEDULED",
        score: 65,
        scoreReason: "Budget ₹55L (+30), Uppal 2 BHK (+20), Visit requested (+15)",
        projectSlug: "orchard-heights",
        preferredLocation: "Uppal",
        propertyType: "APARTMENT",
        configuration: "2 BHK",
        budgetText: "₹58 lakh",
        timeline: "2 months",
        aiSummary: "Works near Uppal Metro; scheduled Sunday morning tour.",
        ownerId: exec2.id,
        daysAgo: 5,
      },
      {
        name: "Divya Menon",
        phone: "+919848011010",
        email: "divya.menon.demo@example.com",
        source: "WEBSITE",
        stage: "NEW",
        score: 50,
        scoreReason: "Budget ₹35L (+30), Shamshabad plot (+20)",
        projectSlug: "sunrise-enclave",
        preferredLocation: "Shamshabad",
        propertyType: "PLOT",
        configuration: "183 sq yds Plot",
        budgetText: "₹35 lakh",
        timeline: "3 months",
        aiSummary: "Looking for investment plot near Shamshabad airport corridor.",
        ownerId: exec1.id,
        daysAgo: 0,
      },
    ];

    for (const item of leadsSeed) {
      const createdAt = new Date(Date.now() - item.daysAgo * 86_400_000);
      const projectId = projectBySlug[item.projectSlug]!;
      const lead = await prisma.lead.create({
        data: {
          name: item.name,
          phone: item.phone,
          email: item.email,
          source: item.source,
          stage: item.stage,
          score: item.score,
          scoreReason: item.scoreReason,
          projectId,
          preferredLocation: item.preferredLocation,
          propertyType: item.propertyType,
          configuration: item.configuration,
          budgetText: item.budgetText,
          timeline: item.timeline,
          aiSummary: item.aiSummary,
          ownerId: item.ownerId,
          createdAt,
        },
      });

      await prisma.consent.create({
        data: {
          leadId: lead.id,
          channel: "ALL",
          granted: true,
          source: item.source,
        },
      });

      await prisma.activity.create({
        data: {
          leadId: lead.id,
          type: "CREATED",
          actor: "System",
          payloadJson: JSON.stringify({ source: item.source, stage: item.stage }),
          createdAt,
        },
      });

      if (item.stage === "VISIT_SCHEDULED") {
        const slot = new Date(Date.now() + 2 * 86_400_000);
        slot.setHours(11, 0, 0, 0);
        await prisma.siteVisit.create({
          data: {
            leadId: lead.id,
            projectId,
            ownerId: item.ownerId,
            slotAt: slot,
            status: "SCHEDULED",
            notes: "Weekend site walkthrough requested",
          },
        });
      }

      if (item.score >= 70 && item.stage !== "CONVERTED") {
        const due = new Date(Date.now() + 4 * 3_600_000);
        await prisma.followUp.create({
          data: {
            leadId: lead.id,
            ownerId: item.ownerId,
            title: `Call ${item.name} regarding ${item.configuration}`,
            channel: "VOICE",
            dueAt: due,
            status: "PENDING",
          },
        });
      }
    }
  }

  // Also ensure sampleExec owns at least 2 seeded leads if none yet
  const execLeadCount = await prisma.lead.count({ where: { ownerId: sampleExec.id } });
  if (execLeadCount === 0) {
    const firstTwo = await prisma.lead.findMany({ take: 2, orderBy: { createdAt: "desc" } });
    for (const l of firstTwo) {
      await prisma.lead.update({ where: { id: l.id }, data: { ownerId: sampleExec.id } });
    }
  }

  // 5. Ensure dashboard demo records (unassigned leads, overdue + today's follow-ups, sample calls)
  const unassignedCount = await prisma.lead.count({ where: { ownerId: null } });
  if (unassignedCount === 0 && projectBySlug["lakeview-residency"] && projectBySlug["greenfield-plots"]) {
    const u1 = await prisma.lead.create({
      data: {
        name: "Nikhil Varma",
        phone: "+919848022001",
        email: "nikhil.varma.demo@example.com",
        source: "META_ADS",
        stage: "NEW",
        score: 78,
        scoreReason: "Budget ₹82L (+30), Narapally 3 BHK (+20), 2 months (+28)",
        projectId: projectBySlug["lakeview-residency"],
        preferredLocation: "Narapally",
        propertyType: "APARTMENT",
        configuration: "3 BHK",
        budgetText: "₹82 lakh",
        timeline: "2 months",
        aiSummary: "Hot Meta Ads enquiry requesting east-facing 3 BHK floor plan and weekend visit.",
        ownerId: null,
      },
    });
    const u2 = await prisma.lead.create({
      data: {
        name: "Padma Latha",
        phone: "+919848022002",
        email: "padma.latha.demo@example.com",
        source: "WEBSITE",
        stage: "NEW",
        score: 52,
        scoreReason: "Budget ₹32L (+30), Ghatkesar plot (+22)",
        projectId: projectBySlug["greenfield-plots"],
        preferredLocation: "Ghatkesar",
        propertyType: "PLOT",
        configuration: "Open plot",
        budgetText: "₹32 lakh",
        timeline: "3 months",
        aiSummary: "Asked about HMDA layout approval and spot registration in Ghatkesar.",
        ownerId: null,
      },
    });
    for (const ul of [u1, u2]) {
      await prisma.consent.create({
        data: { leadId: ul.id, channel: "ALL", granted: true, source: ul.source },
      });
      await prisma.activity.create({
        data: {
          leadId: ul.id,
          type: "CREATED",
          actor: "System",
          payloadJson: JSON.stringify({ source: ul.source, stage: "NEW" }),
        },
      });
    }
  }

  // Ensure at least 1 LOST lead exists for Admin KPI card
  const lostCount = await prisma.lead.count({ where: { stage: "LOST" } });
  if (lostCount === 0 && projectBySlug["orchard-heights"]) {
    const lostLead = await prisma.lead.create({
      data: {
        name: "Ramesh Goud",
        phone: "+919848022003",
        source: "IMPORT",
        stage: "LOST",
        score: 25,
        scoreReason: "Budget below project range",
        projectId: projectBySlug["orchard-heights"],
        preferredLocation: "Uppal",
        configuration: "2 BHK",
        budgetText: "₹38 lakh",
        timeline: "6+ months",
        aiSummary: "Looking below current inventory price range.",
        ownerId: exec1.id,
      },
    });
    await prisma.consent.create({
      data: { leadId: lostLead.id, channel: "ALL", granted: true, source: "IMPORT" },
    });
  }

  // Ensure sampleExec has overdue + today's follow-ups and a site visit today for /my-day
  const sampleExecLeads = await prisma.lead.findMany({
    where: { ownerId: sampleExec.id },
    take: 2,
  });
  if (sampleExecLeads.length > 0) {
    const existingOverdue = await prisma.followUp.count({
      where: { ownerId: sampleExec.id, status: "PENDING", dueAt: { lt: new Date() } },
    });
    if (existingOverdue === 0) {
      await prisma.followUp.create({
        data: {
          leadId: sampleExecLeads[0]!.id,
          ownerId: sampleExec.id,
          title: `Overdue callback — ${sampleExecLeads[0]!.name}`,
          channel: "VOICE",
          dueAt: new Date(Date.now() - 18 * 3_600_000),
          status: "PENDING",
        },
      });
      await prisma.followUp.create({
        data: {
          leadId: (sampleExecLeads[1] ?? sampleExecLeads[0])!.id,
          ownerId: sampleExec.id,
          title: `Today's WhatsApp brochure check-in — ${(sampleExecLeads[1] ?? sampleExecLeads[0])!.name}`,
          channel: "WHATSAPP",
          dueAt: new Date(Date.now() + 2 * 3_600_000),
          status: "PENDING",
        },
      });
    }
    const existingCalls = await prisma.call.count();
    if (existingCalls === 0) {
      await prisma.call.createMany({
        data: [
          {
            leadId: sampleExecLeads[0]!.id,
            language: "en",
            status: "COMPLETED",
            durationSec: 142,
            summary: "Confirmed 3 BHK interest and weekend visit preference.",
            outcome: "Answered — Qualified",
          },
          {
            leadId: (sampleExecLeads[1] ?? sampleExecLeads[0])!.id,
            language: "te",
            status: "FAILED",
            outcome: "No answer — retry scheduled",
          },
        ],
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: "SEED_COMPLETED",
      entityType: "SYSTEM",
      detailJson: JSON.stringify({ seededBy: admin.email, manager: manager.email }),
    },
  });

  console.log("[seed] Done! Demo logins:");
  console.log("  Admin:     admin@tarahomes.in / Admin@12345");
  console.log("  Manager:   manager@tarahomes.in / Manager@12345");
  console.log("  Executive: priya@tarahomes.in / Exec@12345");
  console.log("  Executive: karthik@tarahomes.in / Exec@12345");
}

main()
  .catch((err) => {
    console.error("[seed] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
