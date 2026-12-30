export interface MediaEngineStatus {
  ffmpegFound: boolean;
  ffmpegPath: string | null;
  ffmpegVersion: string | null;
  ffmpegLicenseNote: string | null;
  ffprobeFound: boolean;
  ffprobePath: string | null;
  ffprobeVersion: string | null;
  availableVideoEncoders: string[];
  availableAudioEncoders: string[];
}

export interface MediaStreamInfo {
  index: number;
  codecType: string;
  codecName: string;
  width: number | null;
  height: number | null;
  displayAspectRatio: string | null;
  frameRate: number | null;
  bitRate: number | null;
  sampleRate: number | null;
  channels: number | null;
  channelLayout: string | null;
  language: string | null;
  title: string | null;
}

export interface MediaProbeInfo {
  path: string;
  fileName: string;
  fileSizeBytes: number;
  containerFormat: string;
  durationSecs: number | null;
  bitRate: number | null;
  streamCount: number;
  videoStreams: MediaStreamInfo[];
  audioStreams: MediaStreamInfo[];
  subtitleStreams: MediaStreamInfo[];
  attachmentCount: number;
  tags: [string, string][];
}

export interface MediaOutputReport {
  inputPath: string;
  outputPath: string;
  inputBytes: number;
  outputBytes: number;
  sizeChangePercent: number;
  durationSecs: number | null;
  note: string | null;
}

export interface VideoConvertOptions {
  format: string;
  videoCodec: string | null;
  audioCodec: string | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  crf: number | null;
  videoBitrateKbps: number | null;
  audioBitrateKbps: number | null;
  preserveMetadata: boolean;
}

export interface VideoEditOptions {
  startSecs: number | null;
  endSecs: number | null;
  rotateDegrees: number | null;
  flipH: boolean;
  flipV: boolean;
  width: number | null;
  height: number | null;
  cropAspect: string | null;
  speed: number | null;
  removeAudio: boolean;
}

export interface AudioConvertOptions {
  format: string;
  codec: string | null;
  sampleRate: number | null;
  channels: number | null;
  bitrateKbps: number | null;
  preserveMetadata: boolean;
}

export interface AudioEditOptions {
  startSecs: number | null;
  endSecs: number | null;
  normalizeLoudness: boolean;
  volumeDb: number | null;
  fadeInSecs: number | null;
  fadeOutSecs: number | null;
  speed: number | null;
  reverse: boolean;
  removeSilence: boolean;
  channels: number | null;
}

export interface AudioMetadataUpdate {
  title: string | null;
  artist: string | null;
  album: string | null;
  year: string | null;
  stripAllExisting: boolean;
}
