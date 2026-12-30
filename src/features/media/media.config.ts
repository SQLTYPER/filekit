import type { ToolkitSpec } from "@/types/processing";

export const MEDIA_TOOLKIT_SPEC: ToolkitSpec = {
  id: "media",
  title: "Audio & Video Toolkit",
  tagline: "Local media conversion, trimming, and inspection via optional FFmpeg.",
  overview:
    "Convert, compress, trim, extract audio/frames, and inspect codec metadata across common video and audio formats using a locally installed media engine.",
  acceptedTypesLabel: ".mp4, .mkv, .mov, .avi, .webm, .mp3, .wav, .flac, .aac, .ogg, .m4a",
  targetPhase: "Phase 7 · Planned",
  operations: [
    {
      id: "media-video-convert",
      name: "Video Conversion",
      description: "Convert video containers and codecs locally with clear compatibility notes.",
      acceptedExtensions: ["mp4", "mkv", "mov", "avi", "webm"],
      status: "planned",
    },
    {
      id: "media-video-compress",
      name: "Video Compression & Trim",
      description: "Compress resolution/bitrate or trim start and end ranges without re-uploading.",
      acceptedExtensions: ["mp4", "mkv", "mov", "webm"],
      status: "planned",
    },
    {
      id: "media-extract",
      name: "Extract Audio & Frames",
      description: "Pull audio tracks, thumbnails, or frame snapshots from local videos.",
      acceptedExtensions: ["mp4", "mkv", "mov", "avi"],
      status: "planned",
    },
    {
      id: "media-audio-convert",
      name: "Audio Conversion & Merge",
      description: "Convert bitrates, trim clips, or join multiple local audio tracks.",
      acceptedExtensions: ["mp3", "wav", "flac", "aac", "ogg", "m4a"],
      status: "planned",
    },
    {
      id: "media-inspect",
      name: "Codec & Stream Info",
      description: "Inspect codecs, bitrate, frame rate, sample rate, and container metadata.",
      acceptedExtensions: ["mp4", "mkv", "mp3", "wav", "flac"],
      status: "planned",
    },
  ],
};
