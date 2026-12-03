/**
 * Hack(H)er413 Terms & Conditions - photo/video consent + liability waiver.
 * Linked from the required apply-form checkbox. Have directors review before open.
 */

export const termsIntro = {
  title: "Terms & Conditions",
  lead: "Photo and video consent, and the liability waiver for Hack(H)er413 at UMass Amherst.",
};

export const termsLastUpdated = "December 2, 2026";

export type TermsSection = {
  title: string;
  paragraphs: string[];
};

export const termsSections: TermsSection[] = [
  {
    title: "Agreement",
    paragraphs: [
      "By checking the Hack(H)er413 Terms & Conditions box on your application, or by attending Hack(H)er413, you agree to these terms on behalf of yourself. If you are under 18, a parent or guardian must also agree before you attend.",
      "Hack(H)er413 is organized by student organizers at the University of Massachusetts Amherst (\"Organizers,\" \"we,\" or \"us\"). These terms apply to the Hack(H)er413 event described on hackher413.com, including related workshops, meals, and activities on campus.",
    ],
  },
  {
    title: "Eligibility and conduct",
    paragraphs: [
      "You confirm that you meet the published eligibility rules (currently enrolled in a college or university, or graduated within the last 12 months) and that the information in your application is accurate.",
      "You agree to follow the MLH Code of Conduct and any house rules announced by Organizers. Organizers may remove anyone who creates an unsafe or unwelcoming environment, without a refund of non-existent tickets (attendance is free).",
    ],
  },
  {
    title: "Photo and video consent",
    paragraphs: [
      "You grant Organizers, UMass Amherst partners, and official event sponsors permission to photograph, film, and record you and your projects during the event, and to use those materials in promotional, archival, educational, and fundraising materials (including websites, social media, email, print, and press).",
      "You understand this consent is royalty-free and worldwide for the purposes above. If you need to limit photography for safety or privacy reasons, email hackher413@gmail.com before the event so we can note reasonable accommodations.",
    ],
  },
  {
    title: "Assumption of risk and liability waiver",
    paragraphs: [
      "Hackathons involve extended hours, shared workspaces, food service, optional overnight stays, and use of your own devices and equipment. You acknowledge these ordinary risks and agree to take reasonable care of yourself and others.",
      "To the fullest extent permitted by law, you release and hold harmless the Organizers, the University of Massachusetts, event volunteers, and sponsors from claims arising out of your voluntary participation in Hack(H)er413 - including personal injury, illness, property loss or damage, and travel to or from the venue - except to the extent caused by gross negligence or willful misconduct as determined by a court of competent jurisdiction.",
      "You agree that you are responsible for your personal belongings and electronic devices. Organizers are not liable for theft, damage, or data loss.",
    ],
  },
  {
    title: "Medical and emergencies",
    paragraphs: [
      "You are responsible for any medication or medical care you need during the event. In an emergency, you authorize Organizers to contact emergency services and the emergency contact you provide, if any.",
    ],
  },
  {
    title: "Projects and intellectual property",
    paragraphs: [
      "Unless a sponsor challenge states otherwise in writing, you and your teammates keep ownership of what you build. By submitting a project for judging, you confirm you have the rights to the work you present and that it was built primarily during the event per MLH and event rules.",
    ],
  },
  {
    title: "Privacy",
    paragraphs: [
      "We use application and event information for admissions, logistics, safety, and related communications. We do not sell your personal information. Sponsor recruiters only receive what you choose to share (for example via resume drop or opt-in forms).",
    ],
  },
  {
    title: "Contact",
    paragraphs: [
      "Questions about these terms: hackher413@gmail.com.",
    ],
  },
];
