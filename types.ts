export enum AppState {
  IDLE = 'IDLE',
  ANALYZING_IMAGE = 'ANALYZING_IMAGE',
  SEARCHING_INFO = 'SEARCHING_INFO',
  GENERATING_AUDIO = 'GENERATING_AUDIO',
  READY = 'READY',
  ERROR = 'ERROR'
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
}

export interface ProductData {
  name: string;
  description: string; // From Image analysis
  details: string; // From Search
  sources: GroundingChunk[];
}

export interface AnalysisResult {
  productData: ProductData;
  audioBuffer: AudioBuffer | null;
}
