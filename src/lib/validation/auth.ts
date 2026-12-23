import { z } from "zod";

export const ExamSchema = z.enum(["JEE", "NEET", "GATE"]);
export const NoteLanguageSchema = z.enum(["Hinglish", "English", "Hindi"]);
export const ThemeMoodSchema = z.enum([
  "warm_night",
  "midnight_rain",
  "soft_morning",
]);
export const FontChoiceSchema = z.enum(["sans", "serif", "mono"]);

export const EmailPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password is too long."),
});

export const ChannelInputSchema = z
  .string()
  .trim()
  .min(2, "Enter a channel @handle or YouTube channel URL.")
  .max(200, "Channel input is too long.")
  .refine((val) => {
    // Allow @handle, UC... ID, or youtube.com/@handle / youtube.com/channel/UC...
    if (/^@[A-Za-z0-9._-]{2,60}$/.test(val)) return true;
    if (/^UC[A-Za-z0-9_-]{22}$/.test(val)) return true;
    try {
      const parsed = new URL(val);
      const host = parsed.hostname.toLowerCase();
      if (host !== "youtube.com" && host !== "www.youtube.com" && host !== "m.youtube.com") {
        return false;
      }
      return (
        /^\/@[A-Za-z0-9._-]{2,60}\/?$/.test(parsed.pathname) ||
        /^\/channel\/UC[A-Za-z0-9_-]{22}\/?$/.test(parsed.pathname)
      );
    } catch {
      return false;
    }
  }, "Paste a valid YouTube channel URL (e.g. https://www.youtube.com/@handle) or @handle.");

export const OnboardingSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(50, "Display name must be 50 characters or fewer."),
  exam: ExamSchema,
  isAdultConfirmed: z.boolean(),
  noteLanguage: NoteLanguageSchema,
  channels: z
    .array(ChannelInputSchema)
    .min(1, "Add at least 1 YouTube channel.")
    .max(5, "You can add up to 5 channels."),
});

export const ProfileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(50, "Display name must be 50 characters or fewer.")
    .optional(),
  exam: ExamSchema.optional(),
  noteLanguage: NoteLanguageSchema.optional(),
  isAdultConfirmed: z.boolean().optional(),
  themeMood: ThemeMoodSchema.optional(),
  fontChoice: FontChoiceSchema.optional(),
  hideShorts: z.boolean().optional(),
});

export type OnboardingInput = z.infer<typeof OnboardingSchema>;
export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>;
