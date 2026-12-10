/**
 * Inventory categories from the HUM XIV hardware spreadsheet.
 * Stored as open text in the DB so organizers can add new categories without a migration.
 */
export const HARDWARE_CATEGORIES = [
  "Cables & Connectors",
  "Displays & Lighting",
  "Fasteners & Hardware",
  "Microcontrollers & Dev Boards",
  "Miscellaneous",
  "Motors & Actuators",
  "Passive Components",
  "Power & Batteries",
  "Power Electronics & Drivers",
  "Prototyping Boards",
  "Sensors",
  "Tools & Equipment",
] as const;

export const DEFAULT_HARDWARE_CATEGORY = "Miscellaneous";
