import React, { useEffect, useState, useRef } from 'react';
import { ProductData } from '../types';
import { PlayIcon, PauseIcon, GlobeIcon } from './Icons';

interface InfoOverlayProps {
  data: ProductData;
  audioBuffer: AudioBuffer | null;
  onReset: () => void;
}

const InfoOverlay: React.FC<InfoOverlayProps> = ({ data, audioBuffer, onReset }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    // Initialize AudioContext
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({sampleRate: 24000});
    }

    // Auto-play attempt on mount if buffer exists
    if (audioBuffer) {
      playAudio();
    }

    return () => {
      stopAudio();
      if (audioContextRef.current?.state !== 'closed') {
        audioContextRef.current?.close();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioBuffer]);

  const playAudio = async () => {
    if (!audioBuffer || !audioContextRef.current) return;

    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }

    // Stop previous if running
    if (sourceNodeRef.current) {
      sourceNodeRef.current.stop();
    }

    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    
    source.onended = () => setIsPlaying(false);
    
    source.start();
    sourceNodeRef.current = source;
    setIsPlaying(true);
  };

  const stopAudio = () => {
    if (sourceNodeRef.current) {
      sourceNodeRef.current.stop();
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  };

  const toggleAudio = () => {
    if (isPlaying) {
      stopAudio();
    } else {
      playAudio();
    }
  };

  // Process markdown lightly for display
  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('##')) return <h3 key={i} className="text-lg font-bold mt-3 mb-1 text-cyan-300">{line.replace(/#/g, '')}</h3>;
      if (line.startsWith('**')) return <p key={i} className="font-bold mt-2">{line.replace(/\*\*/g, '')}</p>;
      if (line.startsWith('* ') || line.startsWith('- ')) return <li key={i} className="ml-4 list-disc text-gray-200 text-sm">{line.substring(2)}</li>;
      return <p key={i} className="mb-1 text-sm leading-relaxed text-gray-100">{line}</p>;
    });
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Top Bar: Identification */}
      <div className="bg-gradient-to-b from-black/80 to-transparent p-6 pointer-events-auto backdrop-blur-sm">
        <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400 drop-shadow-sm">
          {data.name}
        </h1>
        <p className="text-gray-300 italic text-sm mt-1 border-l-2 border-cyan-500 pl-3">
          {data.description}
        </p>
      </div>

      {/* Spacer */}
      <div className="flex-grow" />

      {/* Bottom Card: Details & Audio */}
      <div className="bg-black/80 backdrop-blur-md rounded-t-3xl border-t border-white/10 p-6 pointer-events-auto shadow-2xl max-h-[60vh] flex flex-col">
        
        {/* Audio Controller */}
        {audioBuffer && (
          <div className="flex items-center justify-between bg-white/10 rounded-xl p-3 mb-4 border border-white/5">
            <div className="flex items-center gap-3">
              <button 
                onClick={toggleAudio}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-cyan-500 text-white hover:bg-cyan-400 transition-all shadow-lg shadow-cyan-500/30"
              >
                {isPlaying ? <PauseIcon /> : <PlayIcon />}
              </button>
              <div className="flex flex-col">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">AI Narration</span>
                <span className="text-xs text-gray-400">Listening to product guide</span>
              </div>
            </div>
            
            {/* Visualizer bars animation (fake) */}
            {isPlaying && (
              <div className="flex gap-1 items-end h-6">
                 <div className="w-1 bg-cyan-400 animate-[bounce_0.8s_infinite] h-3"></div>
                 <div className="w-1 bg-purple-400 animate-[bounce_1.2s_infinite] h-5"></div>
                 <div className="w-1 bg-cyan-400 animate-[bounce_0.6s_infinite] h-2"></div>
                 <div className="w-1 bg-purple-400 animate-[bounce_1.0s_infinite] h-4"></div>
              </div>
            )}
          </div>
        )}

        {/* Content Scroll Area */}
        <div className="overflow-y-auto pr-2 mb-4">
           {formatText(data.details)}
        </div>

        {/* Source Links (Grounding) */}
        {data.sources.length > 0 && (
          <div className="mt-2 pt-3 border-t border-white/10">
            <p className="text-xs text-gray-500 mb-2 font-semibold uppercase tracking-widest">Sources</p>
            <div className="flex flex-wrap gap-2">
              {data.sources.map((source, idx) => (
                <a 
                  key={idx} 
                  href={source.web?.uri} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-1 text-xs bg-white/5 hover:bg-white/10 px-2 py-1 rounded-md transition-colors text-cyan-200 truncate max-w-[150px]"
                >
                  <GlobeIcon />
                  <span className="truncate">{source.web?.title || 'Web Result'}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* New Scan Button */}
        <button 
          onClick={onReset}
          className="mt-6 w-full py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl font-semibold text-white transition-all active:scale-95"
        >
          Scan Another Product
        </button>
      </div>
    </div>
  );
};

export default InfoOverlay;
