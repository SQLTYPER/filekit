import type { ToolkitSpec } from "@/types/processing";

export const MEDIA_TOOLKIT_SPEC: ToolkitSpec = {
  id: "media",
  title: "Audio & Video Toolkit",
  tagline: "Local media conversion, editing, compression, subtitles, and inspection via FFmpeg.",
  overview:
    "Process video and audio strictly on-device through user-installed FFmpeg and FFprobe binaries with zero shell interpolation, real progress parsing, and atomic output validation.",
  acceptedTypesLabel: ".mp4, .mkv, .mov, .avi, .webm, .mpeg, .ts, .3gp, .mp3, .wav, .flac, .aac, .m4a, .ogg, .opus, .wma, .aiff",
  targetPhase: "Phase 7 · Active",
  operations: [
    {
      id: "media-video-convert",
      name: "Video Converter & Compressor",
      description: "Convert containers/codecs, adjust CRF/bitrate/resolution/FPS, and compare file sizes honestly.",
      acceptedExtensions: ["mp4", "mkv", "mov", "avi", "webm", "mpeg", "ts", "3gp"],
      status: "planned",
    },
    {
      id: "media-video-edit",
      name: "Video Editor, Split, Merge & GIF",
      description: "Trim, rotate, flip, crop, speed-adjust, split, merge, extract frames, manage subtitles, and build palette GIFs.",
      acceptedExtensions: ["mp4", "mkv", "mov", "avi", "webm"],
      status: "planned",
    },
    {
      id: "media-audio-suite",
      name: "Audio Converter, Editor & Tags",
      description: "Convert MP3/WAV/FLAC/AAC/M4A/OGG/Opus/WMA/AIFF, trim, merge, split, normalize, fade, reverse, and edit metadata.",
      acceptedExtensions: ["mp3", "wav", "flac", "aac", "m4a", "ogg", "opus", "wma", "aiff"],
      status: "planned",
    },
    {
      id: "media-inspect",
      name: "FFprobe Media Inspector",
      description: "Inspect streams, codecs, bitrates, resolution, frame rate, subtitles, attachments, and tags.",
      acceptedExtensions: ["mp4", "mkv", "mov", "mp3", "wav", "flac"],
      status: "planned",
    },
  ],
};
