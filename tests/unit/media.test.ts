import { describe, expect, it } from "vitest";
import { MEDIA_TOOLKIT_SPEC } from "@/features/media/media.config";

describe("Audio & Video Toolkit configuration", () => {
  it("declares Phase 7 active status and lists major media formats", () => {
    expect(MEDIA_TOOLKIT_SPEC.id).toBe("media");
    expect(MEDIA_TOOLKIT_SPEC.targetPhase).toContain("Active");
    expect(MEDIA_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".mp4");
    expect(MEDIA_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".mkv");
    expect(MEDIA_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".mp3");
    expect(MEDIA_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".flac");
    expect(MEDIA_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".opus");
  });

  it("includes video, edit, audio, and inspector operation specs", () => {
    const ids = MEDIA_TOOLKIT_SPEC.operations.map((o) => o.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "media-video-convert",
        "media-video-edit",
        "media-audio-suite",
        "media-inspect",
      ])
    );
  });
});
