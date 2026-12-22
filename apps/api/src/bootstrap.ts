import argon2 from "argon2";
import { prisma } from "@tara/db";
import { lakhsToPaise } from "@tara/shared";
import { env, logger } from "./config.js";
import { loadTemperatureThresholds } from "./modules/settings/service.js";

/** Creates the first administrator from BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD, once. */
async function createFirstAdmin(): Promise<void> {
  const email = env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
  if (!email || !env.BOOTSTRAP_ADMIN_PASSWORD) return;
  if (env.BOOTSTRAP_ADMIN_PASSWORD.length < 10) {
    logger.error("BOOTSTRAP_ADMIN_PASSWORD must have at least 10 characters. No administrator was created.");
    return;
  }
  if (await prisma.user.findUnique({ where: { email } })) return;
  await prisma.user.create({
    data: { email, name: "Administrator", role: "SUPER_ADMIN", passwordHash: await argon2.hash(env.BOOTSTRAP_ADMIN_PASSWORD) },
  });
  logger.info("Created the first administrator account.");
}

/**
 * Idempotent startup bootstrap so a fresh Neon PostgreSQL database on Render Free Tier
 * automatically has the 3 sample staff logins, 8 Hyderabad projects, units, leads,
 * and approved Tara AI knowledge chunks without requiring Render Shell.
 */
export async function ensureDatabaseSeeded(): Promise<void> {
  try {
    await createFirstAdmin();
    await loadTemperatureThresholds();
    // Sample accounts have published passwords, so production gets them only when asked for
    if (env.NODE_ENV === "production" && env.SEED_DEMO_DATA !== "true") return;

    const [adminExists, projectCount] = await Promise.all([
      prisma.user.findUnique({ where: { email: "admin.tara@gmail.com" } }),
      prisma.project.count(),
    ]);

    if (adminExists && projectCount >= 6) {
      return;
    }

    logger.info("Bootstrapping Tara AI database with sample accounts and Hyderabad inventory...");

    const [adminHash, managerHash, execHash] = await Promise.all([
      argon2.hash("Admin@1234"),
      argon2.hash("Manager@1234"),
      argon2.hash("Executive@1234"),
    ]);

    await prisma.user.upsert({
      where: { email: "admin.tara@gmail.com" },
      update: {},
      create: {
        email: "admin.tara@gmail.com",
        name: "Tara Admin",
        phone: "+919000020001",
        passwordHash: adminHash,
        role: "ADMIN",
      },
    });

    const mgr = await prisma.user.upsert({
      where: { email: "manager.tara@gmail.com" },
      update: {},
      create: {
        email: "manager.tara@gmail.com",
        name: "Tara Sales Manager",
        phone: "+919000020002",
        passwordHash: managerHash,
        role: "MANAGER",
      },
    });

    const exec = await prisma.user.upsert({
      where: { email: "executive.tara@gmail.com" },
      update: { managerId: mgr.id },
      create: {
        email: "executive.tara@gmail.com",
        name: "Tara Executive",
        phone: "+919000020003",
        passwordHash: execHash,
        role: "EXECUTIVE",
        managerId: mgr.id,
      },
    });

    if (projectCount === 0) {
      const locNames = [
        "Narapally",
        "Ghatkesar",
        "Kompally",
        "Uppal",
        "Shamshabad",
        "Miyapur",
        "Kokapet",
        "Tellapur",
      ];
      const locs: Record<string, string> = {};
      for (const name of locNames) {
        const l = await prisma.location.upsert({
          where: { name },
          update: {},
          create: { name, city: "Hyderabad" },
        });
        locs[name] = l.id;
      }

      const catalog = [
        {
          slug: "lakeview-residency",
          name: "Lakeview Residency",
          loc: "Narapally",
          address: "Plot 14, Warangal Highway Corridor, Narapally, Hyderabad 500088",
          type: "APARTMENT",
          status: "READY",
          approvals: "HMDA Approved • TS RERA P02200009101",
          desc: "2 and 3 BHK lake-facing apartments along the Narapally corridor, 10 mins from Infosys Pocharam SEZ.",
          minP: 68,
          maxP: 92,
          minA: 1150,
          maxA: 1680,
          cfg: "2 and 3 BHK",
          theme: "lakeview",
          units: [
            { number: "A-201", config: "2 BHK", floor: 2, areaSqft: 1150, price: 68, facing: "East" },
            { number: "A-404", config: "3 BHK", floor: 4, areaSqft: 1490, price: 80, facing: "East" },
          ],
        },
        {
          slug: "greenfield-plots",
          name: "Greenfield Plots",
          loc: "Ghatkesar",
          address: "Survey 82, ORR Exit 9 Growth Corridor, Ghatkesar, Hyderabad 501301",
          type: "PLOT",
          status: "READY",
          approvals: "HMDA Final Layout • TS RERA P02200008412",
          desc: "Clear-title HMDA-approved open residential plots near ORR Exit 9 with immediate registration.",
          minP: 25,
          maxP: 46,
          minA: 1500,
          maxA: 2400,
          cfg: "167 to 267 sq yds",
          theme: "greenfield",
          units: [
            { number: "P-12", config: "167 sq yds Plot", floor: 0, areaSqft: 1503, price: 25, facing: "East" },
            { number: "P-19", config: "200 sq yds Plot", floor: 0, areaSqft: 1800, price: 30, facing: "North" },
          ],
        },
        {
          slug: "courtyard-villas",
          name: "Courtyard Villas",
          loc: "Kompally",
          address: "Greenway Avenue, Kompally, Medchal, Hyderabad 500014",
          type: "VILLA",
          status: "ONGOING",
          approvals: "HMDA Approved • TS RERA P02200009544",
          desc: "Low-density 4 BHK triplex courtyard villas in Kompally with private garden decks.",
          minP: 140,
          maxP: 185,
          minA: 2650,
          maxA: 3400,
          cfg: "4 BHK Triplex Villas",
          theme: "courtyard",
          units: [
            { number: "V-04", config: "4 BHK Villa", floor: 0, areaSqft: 2650, price: 140, facing: "East" },
            { number: "V-11", config: "4 BHK Villa", floor: 0, areaSqft: 3100, price: 165, facing: "West" },
          ],
        },
        {
          slug: "orchard-heights",
          name: "Orchard Heights",
          loc: "Uppal",
          address: "Metro Link Road, Uppal, Hyderabad 500039",
          type: "APARTMENT",
          status: "ONGOING",
          approvals: "GHMC Approved • TS RERA P02400007721",
          desc: "Smart 2 and 3 BHK family apartments 6 minutes from Uppal Metro Station.",
          minP: 55,
          maxP: 78,
          minA: 1080,
          maxA: 1520,
          cfg: "2 and 3 BHK",
          theme: "orchard",
          units: [
            { number: "C-105", config: "2 BHK", floor: 1, areaSqft: 1080, price: 55, facing: "East" },
            { number: "C-502", config: "3 BHK", floor: 5, areaSqft: 1520, price: 78, facing: "North" },
          ],
        },
        {
          slug: "sunrise-enclave",
          name: "Sunrise Enclave",
          loc: "Shamshabad",
          address: "Airport Express Corridor, Shamshabad, Hyderabad 501218",
          type: "PLOT",
          status: "READY",
          approvals: "HMDA Approved • TS RERA P02400008819",
          desc: "HMDA residential plots 15 minutes from Rajiv Gandhi International Airport.",
          minP: 32,
          maxP: 54,
          minA: 1650,
          maxA: 2700,
          cfg: "183 to 300 sq yds",
          theme: "sunrise",
          units: [
            { number: "S-08", config: "183 sq yds Plot", floor: 0, areaSqft: 1650, price: 32, facing: "East" },
          ],
        },
        {
          slug: "cedar-park",
          name: "Cedar Park",
          loc: "Miyapur",
          address: "Miyapur–Bachupally Link Road, Miyapur, Hyderabad 500049",
          type: "APARTMENT",
          status: "ONGOING",
          approvals: "GHMC Approved • TS RERA P02400009033",
          desc: "2 and 3 BHK gated community residences 20 minutes from HITEC City.",
          minP: 74,
          maxP: 104,
          minA: 1240,
          maxA: 1790,
          cfg: "2 and 3 BHK",
          theme: "cedar",
          units: [
            { number: "D-303", config: "2 BHK", floor: 3, areaSqft: 1240, price: 74, facing: "West" },
          ],
        },
        {
          slug: "kokapet-sky-residences",
          name: "Kokapet Sky Residences",
          loc: "Kokapet",
          address: "Neopolis Financial District Link, Kokapet, Hyderabad 500075",
          type: "APARTMENT",
          status: "ONGOING",
          approvals: "HMDA High-Rise Approved • TS RERA P02400009912",
          desc: "Signature 3 and 4 BHK sky-deck residences 5 minutes from Financial District.",
          minP: 145,
          maxP: 195,
          minA: 2150,
          maxA: 3050,
          cfg: "3 and 4 BHK Sky Residences",
          theme: "courtyard",
          units: [
            { number: "K-1402", config: "3 BHK Sky", floor: 14, areaSqft: 2150, price: 145, facing: "East" },
          ],
        },
        {
          slug: "tellapur-garden-villas",
          name: "Tellapur Garden Villas",
          loc: "Tellapur",
          address: "ORR Exit 2 Growth Corridor, Tellapur, Hyderabad 502032",
          type: "VILLA",
          status: "READY",
          approvals: "HMDA Final Approved • TS RERA P01100008941",
          desc: "Ready-to-move 4 BHK contemporary garden villas 12 minutes from Gachibowli.",
          minP: 160,
          maxP: 205,
          minA: 2950,
          maxA: 3550,
          cfg: "4 BHK Garden Villas",
          theme: "orchard",
          units: [
            { number: "T-09", config: "4 BHK Villa", floor: 0, areaSqft: 2950, price: 160, facing: "East" },
          ],
        },
      ];

      let firstProjectId: string | null = null;
      for (const item of catalog) {
        const p = await prisma.project.create({
          data: {
            slug: item.slug,
            name: item.name,
            locationId: locs[item.loc]!,
            address: item.address,
            propertyType: item.type,
            status: item.status,
            approvals: item.approvals,
            description: item.desc,
            highlightsJson: JSON.stringify([`${item.approvals}`, `Located in ${item.loc}, Hyderabad`]),
            amenitiesJson: JSON.stringify(["Clubhouse", "24/7 Security", "Landscaped Park", "EV Charging"]),
            minPricePaise: lakhsToPaise(item.minP),
            maxPricePaise: lakhsToPaise(item.maxP),
            minAreaSqft: item.minA,
            maxAreaSqft: item.maxA,
            configurations: item.cfg,
            heroTheme: item.theme,
          },
        });
        if (!firstProjectId) firstProjectId = p.id;

        for (const u of item.units) {
          await prisma.unit.create({
            data: {
              projectId: p.id,
              number: u.number,
              config: u.config,
              floor: u.floor,
              areaSqft: u.areaSqft,
              pricePaise: lakhsToPaise(u.price),
              facing: u.facing,
              status: "AVAILABLE",
            },
          });
        }

        await prisma.knowledgeChunk.createMany({
          data: [
            {
              projectId: p.id,
              title: `${item.name} Approved Pricing & RERA`,
              category: "PRICING",
              text: `${item.name} in ${item.loc} (${item.approvals}) offers ${item.cfg} starting from ₹${item.minP} lakh.`,
              sourceRef: `${item.name} Price Sheet`,
              approved: true,
              lastVerifiedAt: new Date(),
              version: 1,
            },
            {
              projectId: p.id,
              title: `${item.name} Approvals & Bank Loans`,
              category: "APPROVALS",
              text: `${item.name} holds ${item.approvals}, eligible for SBI, HDFC, ICICI, and Axis home loans.`,
              sourceRef: `${item.name} Legal Dossier`,
              approved: true,
              lastVerifiedAt: new Date(),
              version: 1,
            },
            {
              projectId: p.id,
              title: `${item.name} Location & Connectivity`,
              category: "LOCATION",
              text: `${item.name} is located at ${item.address} in ${item.loc}, Hyderabad with strong highway and metro connectivity.`,
              sourceRef: `${item.name} Location Map`,
              approved: true,
              lastVerifiedAt: new Date(),
              version: 1,
            },
          ],
        });
      }

      if (firstProjectId && (await prisma.lead.count()) === 0) {
        const lead = await prisma.lead.create({
          data: {
            name: "Ravi Kumar",
            phone: "+919848011001",
            email: "ravi.demo@example.com",
            source: "WEBSITE",
            stage: "QUALIFIED",
            score: 85,
            scoreReason: "Budget ₹80L fits Lakeview 3 BHK (+30), Narapally match (+20), 2 months (+30)",
            projectId: firstProjectId,
            preferredLocation: "Narapally",
            propertyType: "APARTMENT",
            configuration: "3 BHK",
            budgetText: "₹80 lakh",
            timeline: "2 months",
            ownerId: exec.id,
          },
        });
        await prisma.consent.create({
          data: { leadId: lead.id, channel: "ALL", granted: true, source: "WEBSITE" },
        });
      }
    }

    logger.info("Tara AI database bootstrap complete.");
  } catch (err) {
    logger.error({ err }, "Database bootstrap check failed");
  }
}
