import { describe, expect, it } from "vitest";
import { ROUTE_IDS } from "@/app/routes";
import { PLAIN_HELP_TERMS } from "@/components/common/HelpTip";
import {
  HELP_ARTICLES,
  HELP_CATEGORIES,
  getHelpArticleById,
  searchHelpArticles,
} from "@/data/helpCenter";
import { SHORTCUTS, formatShortcutKeys, isTypingTarget } from "@/data/shortcuts";
import { WALKTHROUGHS, getWalkthroughById } from "@/data/walkthroughs";
import { DEFAULT_SETTINGS } from "@/types/settings";

describe("Phase D — Help Centre, Shortcuts, Walkthroughs & Tips", () => {
  it("finds relevant help articles for natural-language beginner questions", () => {
    const pdf = searchHelpArticles("How do I compress a PDF?");
    expect(pdf.length).toBeGreaterThan(0);
    expect(pdf[0].id).toBe("pdf-compress");

    const saved = searchHelpArticles("Where are my processed files saved?");
    expect(saved.some((a) => a.id === "gs-output-folder")).toBe(true);

    const cancel = searchHelpArticles("How do I cancel a processing job?");
    expect(cancel.some((a) => a.id === "queue-overview")).toBe(true);

    const privacy = searchHelpArticles("How does FileKit protect my privacy?");
    expect(privacy.some((a) => a.id === "privacy-overview")).toBe(true);

    const missing = searchHelpArticles("zzznonexistentqueryxyz");
    expect(missing).toEqual([]);
  });

  it("filters help articles by category and maintains valid cross-references", () => {
    const catIds = new Set(HELP_CATEGORIES.map((c) => c.id));
    for (const article of HELP_ARTICLES) {
      expect(catIds.has(article.category)).toBe(true);
      expect(ROUTE_IDS.includes(article.openRoute)).toBe(true);
      expect(article.openRoute).not.toBe("advanced");
      expect(article.steps.length).toBeGreaterThan(0);
      expect(article.mistakes.length).toBeGreaterThan(0);
      for (const relId of article.relatedIds) {
        expect(getHelpArticleById(relId)).toBeDefined();
      }
      if (article.walkthroughId) {
        expect(getWalkthroughById(article.walkthroughId)).toBeDefined();
      }
    }

    const pdfOnly = searchHelpArticles("", "pdf");
    expect(pdfOnly.length).toBeGreaterThan(0);
    expect(pdfOnly.every((a) => a.category === "pdf")).toBe(true);
  });

  it("keeps shortcut registry unique and formats keys properly", () => {
    const ids = new Set<string>();
    for (const sc of SHORTCUTS) {
      expect(ids.has(sc.id)).toBe(false);
      ids.add(sc.id);
      expect(sc.keys.length).toBeGreaterThan(0);
    }
    expect(formatShortcutKeys(["Ctrl", "Shift", "Z"])).toBe("Ctrl + Shift + Z");
    expect(isTypingTarget(null)).toBe(false);
  });

  it("validates guided walkthrough routes and step structure", () => {
    for (const wt of WALKTHROUGHS) {
      expect(wt.steps.length).toBeGreaterThan(0);
      for (const step of wt.steps) {
        expect(ROUTE_IDS.includes(step.route)).toBe(true);
        expect(step.title.length).toBeGreaterThan(0);
        expect(step.body.length).toBeGreaterThan(0);
      }
    }
  });

  it("includes plain-English and advanced contextual help terms plus dismissedTips default", () => {
    expect(PLAIN_HELP_TERMS.DPI.beginner.length).toBeGreaterThan(10);
    expect(PLAIN_HELP_TERMS.Bitrate.beginner.length).toBeGreaterThan(10);
    expect(PLAIN_HELP_TERMS.Metadata.advanced?.length).toBeGreaterThan(10);
    expect(DEFAULT_SETTINGS.dismissedTips).toEqual([]);
  });
});
