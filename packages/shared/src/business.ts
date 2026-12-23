/** The company's real contact details. Every page, email and link reads them from here. */
export const BUSINESS = {
  name: "The Hyderabad Properties",
  phoneDisplay: "+91 92480 28888",
  phoneE164: "+919248028888",
  email: "kishore@thehyderabadproperties.com",
  addressLines: ["1079, Ayyappa Society Road", "Anirudh Arcade, Madhapur", "Hyderabad, Telangana"],
  /** The office pin from the company's previous website. */
  map: { latitude: 17.4482579, longitude: 78.3936652 },
  social: [
    { name: "Facebook", url: "https://www.facebook.com/TheHyderabadProperties/" },
    { name: "Instagram", url: "https://www.instagram.com/TheHyderabadProperties/" },
    { name: "YouTube", url: "https://www.youtube.com/channel/UCVchiEKWU28oFuxylLGFUWQ" },
    { name: "LinkedIn", url: "https://www.linkedin.com/in/the-hyderabad-properties-41a5b21a4/" },
    { name: "X", url: "https://twitter.com/hyd_properties" },
  ],
} as const;

/** Opens a WhatsApp chat with the office, with the message already typed. */
export const whatsappUrl = (message: string) =>
  `https://wa.me/${BUSINESS.phoneE164.replace("+", "")}?text=${encodeURIComponent(message)}`;
