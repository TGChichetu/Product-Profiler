import React, { useState, useRef } from 'react';
import { CameraIcon, SparklesIcon } from './components/Icons';
import InfoOverlay from './components/InfoOverlay';
import { identifyProduct, searchProductDetails, generateNarration } from './services/geminiService';
import { decode, decodeAudioData } from './services/audioUtils';
import { AppState, ProductData } from './types';

function App() {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [productData, setProductData] = useState<ProductData | null>(null);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Reset state
    setProductData(null);
    setAudioBuffer(null);
    
    // Read file for preview
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Data = e.target?.result as string;
      setImageSrc(base64Data);
      processImage(base64Data, file.type);
    };
    reader.readAsDataURL(file);
  };

  const processImage = async (fullBase64: string, mimeType: string) => {
    setAppState(AppState.ANALYZING_IMAGE);
    
    try {
      // 1. Vision: Identify
      const base64Data = fullBase64.split(',')[1];
      const identity = await identifyProduct(base64Data, mimeType);
      
      setAppState(AppState.SEARCHING_INFO);

      // 2. Search: Get Details
      const detailsResult = await searchProductDetails(identity.name);
      
      const combinedData: ProductData = {
        name: identity.name,
        description: identity.description,
        details: detailsResult.text,
        sources: detailsResult.sources
      };
      
      setProductData(combinedData);
      setAppState(AppState.GENERATING_AUDIO);

      // 3. Audio: Generate TTS
      // We pass the name + the concise details to the TTS generator
      const audioBase64 = await generateNarration(`Product: ${combinedData.name}. ${combinedData.description}. Details: ${combinedData.details}`);
      
      // Decode audio for playback
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({sampleRate: 24000});
      const decodedBytes = decode(audioBase64);
      const buffer = await decodeAudioData(decodedBytes, audioCtx, 24000, 1);
      
      setAudioBuffer(buffer);
      setAppState(AppState.READY);

    } catch (error) {
      console.error(error);
      setAppState(AppState.ERROR);
    }
  };

  const resetApp = () => {
    setAppState(AppState.IDLE);
    setImageSrc(null);
    setProductData(null);
    setAudioBuffer(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const triggerCamera = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="min-h-screen bg-black text-white overflow-hidden relative selection:bg-cyan-500/30">
      
      {/* Background Image Layer */}
      {imageSrc ? (
        <div 
          className="absolute inset-0 bg-cover bg-center transition-opacity duration-700 opacity-100"
          style={{ backgroundImage: `url(${imageSrc})` }}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"></div>
        </div>
      ) : (
        /* Idle Background Animation */
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-[-20%] left-[-20%] w-[140%] h-[140%] bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-cyan-900/20 via-black to-black animate-pulse"></div>
          <div className="absolute inset-0 flex items-center justify-center opacity-20">
             <div className="w-64 h-64 border border-cyan-500/30 rounded-full animate-[ping_3s_ease-in-out_infinite]"></div>
             <div className="w-48 h-48 border border-purple-500/30 rounded-full absolute animate-[ping_3s_ease-in-out_infinite_1s]"></div>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="relative z-10 h-screen flex flex-col">
        
        {/* Header / Brand */}
        {appState === AppState.IDLE && (
          <header className="p-6 text-center pt-12">
            <div className="inline-flex items-center gap-2 mb-2">
              <SparklesIcon />
              <span className="text-cyan-400 font-bold tracking-wider text-sm uppercase">LensAI</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white via-cyan-100 to-cyan-400 drop-shadow-2xl">
              Product Explorer
            </h1>
            <p className="text-gray-400 mt-4 max-w-xs mx-auto text-sm leading-relaxed">
              Point your camera at any product. We'll identify it, find prices, and narrate the details.
            </p>
          </header>
        )}

        {/* Loading States Overlay */}
        {(appState !== AppState.IDLE && appState !== AppState.READY && appState !== AppState.ERROR) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm z-30">
            <div className="relative">
              <div className="w-16 h-16 border-4 border-white/20 border-t-cyan-400 rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <SparklesIcon />
              </div>
            </div>
            <h2 className="mt-6 text-xl font-semibold text-cyan-300 tracking-wide animate-pulse">
              {appState === AppState.ANALYZING_IMAGE && "Identifying Object..."}
              {appState === AppState.SEARCHING_INFO && "Searching Web..."}
              {appState === AppState.GENERATING_AUDIO && "Synthesizing Voice..."}
            </h2>
          </div>
        )}

        {/* Error State */}
        {appState === AppState.ERROR && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30 p-8 text-center">
            <div className="text-red-400 mb-4 text-5xl">!</div>
            <h2 className="text-2xl font-bold text-white mb-2">Something went wrong</h2>
            <p className="text-gray-400 mb-8">We couldn't process the image or connect to the AI.</p>
            <button 
              onClick={resetApp}
              className="px-8 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-colors"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Ready State: AR Overlay */}
        {appState === AppState.READY && productData && (
          <InfoOverlay 
            data={productData} 
            audioBuffer={audioBuffer} 
            onReset={resetApp} 
          />
        )}

        {/* Footer / Controls (Only visible when IDLE) */}
        {appState === AppState.IDLE && (
          <div className="mt-auto p-8 pb-12 flex justify-center">
            <input 
              type="file" 
              accept="image/*" 
              capture="environment"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileSelect}
            />
            
            <button 
              onClick={triggerCamera}
              className="group relative flex items-center justify-center w-20 h-20 rounded-full bg-white text-black shadow-[0_0_40px_-10px_rgba(34,211,238,0.6)] hover:scale-110 transition-transform duration-300"
            >
              <div className="absolute inset-0 rounded-full border border-white/30 scale-125 opacity-0 group-hover:scale-150 group-hover:opacity-100 transition-all duration-500"></div>
              <CameraIcon />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
