import { open } from "@tauri-apps/plugin-dialog";
import { invokeNative, isNativeRuntime } from "@/services/native";
import type {
  AudioConvertOptions,
  AudioEditOptions,
  AudioMetadataUpdate,
  MediaEngineStatus,
  MediaOutputReport,
  MediaProbeInfo,
  VideoConvertOptions,
  VideoEditOptions,
} from "@/types/media";
import type { OverwritePolicy } from "@/types/processing";

export async function pickVideoFiles(multiple = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select video file(s)" : "Select a video file",
    filters: [
      { name: "Video", extensions: ["mp4", "mkv", "mov", "avi", "webm", "mpeg", "mpg", "ts", "3gp", "gif"] },
    ],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickAudioFiles(multiple = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select audio file(s)" : "Select an audio file",
    filters: [
      { name: "Audio", extensions: ["mp3", "wav", "flac", "aac", "m4a", "ogg", "opus", "wma", "aiff"] },
    ],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickSubtitleFile(): Promise<string | null> {
  if (!isNativeRuntime()) return null;
  const selected = await open({
    multiple: false,
    directory: false,
    title: "Select subtitle file",
    filters: [{ name: "Subtitles", extensions: ["srt", "ass", "ssa", "vtt"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickExecutable(title: string): Promise<string | null> {
  if (!isNativeRuntime()) return null;
  const selected = await open({
    multiple: false,
    directory: false,
    title,
    filters: [{ name: "Executable", extensions: ["exe"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function mediaEngineStatus(): Promise<MediaEngineStatus> {
  return invokeNative<MediaEngineStatus>("media_engine_status");
}

export async function mediaSetEnginePaths(
  ffmpegPath: string | null,
  ffprobePath: string | null
): Promise<MediaEngineStatus> {
  return invokeNative<MediaEngineStatus>("media_set_engine_paths", {
    ffmpegPath: ffmpegPath || null,
    ffprobePath: ffprobePath || null,
  });
}

export async function mediaProbe(path: string): Promise<MediaProbeInfo> {
  return invokeNative<MediaProbeInfo>("media_probe", { path });
}

export async function mediaVideoConvert(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  options: VideoConvertOptions;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_video_convert", params);
}

export async function mediaVideoCompress(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  preset: string;
  maxHeight: number | null;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_video_compress", params);
}

export async function mediaVideoEdit(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  options: VideoEditOptions;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_video_edit", params);
}

export async function mediaVideoMerge(params: {
  inputPaths: string[];
  outputDir: string;
  outputName: string;
  reencode: boolean;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_video_merge", params);
}

export async function mediaVideoSplit(params: {
  inputPath: string;
  outputDir: string;
  segmentSecs: number;
  overwritePolicy: OverwritePolicy;
}): Promise<string[]> {
  return invokeNative<string[]>("media_video_split", params);
}

export async function mediaExtractFrame(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  timestampSecs: number;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("media_extract_frame", params);
}

export async function mediaCreateGif(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  startSecs: number;
  durationSecs: number;
  width: number;
  fps: number;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_create_gif", params);
}

export async function mediaExtractSubtitle(params: {
  inputPath: string;
  streamIndex: number;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("media_extract_subtitle", params);
}

export async function mediaAddOrStripSubtitles(params: {
  inputPath: string;
  subtitleFile: string | null;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("media_add_or_strip_subtitles", params);
}

export async function mediaReplaceAudioTrack(params: {
  videoPath: string;
  audioPath: string;
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("media_replace_audio_track", params);
}

export async function mediaAudioConvert(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  options: AudioConvertOptions;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_audio_convert", params);
}

export async function mediaAudioEdit(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  options: AudioEditOptions;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_audio_edit", params);
}

export async function mediaAudioMerge(params: {
  inputPaths: string[];
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
}): Promise<MediaOutputReport> {
  return invokeNative<MediaOutputReport>("media_audio_merge", params);
}

export async function mediaAudioSplit(params: {
  inputPath: string;
  outputDir: string;
  segmentSecs: number;
  overwritePolicy: OverwritePolicy;
}): Promise<string[]> {
  return invokeNative<string[]>("media_audio_split", params);
}

export async function mediaAudioUpdateMetadata(params: {
  inputPath: string;
  outputDir: string;
  outputName: string;
  metadata: AudioMetadataUpdate;
  overwritePolicy: OverwritePolicy;
}): Promise<string> {
  return invokeNative<string>("media_audio_update_metadata", params);
}
