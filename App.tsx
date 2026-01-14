
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ALL_SURAS, COLORS, RECITERS } from './constants';
import { Surah, RecitationResult, WordStatus, UserProgress, Reciter } from './types';
import { analyzeRecitation } from './services/geminiService';
import { 
  BookOpen, 
  Mic, 
  Square, 
  RefreshCcw, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  History,
  TrendingUp,
  Award,
  Loader2,
  Play,
  Pause,
  Headphones,
  User,
  Search,
  Volume2,
  VolumeX,
  Book as BookIcon,
  ChevronLeft,
  ChevronRight,
  PlayCircle,
  PauseCircle,
  SkipForward,
  SkipBack
} from 'lucide-react';

type ViewMode = 'hafiz' | 'mushaf';

const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('hafiz');
  const [selectedSurah, setSelectedSurah] = useState<Surah>(ALL_SURAS[0]);
  const [selectedAyahIndex, setSelectedAyahIndex] = useState(0);
  const [selectedReciter, setSelectedReciter] = useState<Reciter>(RECITERS[0]);
  
  // Audio State
  const [isRecording, setIsRecording] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isFetchingSurah, setIsFetchingSurah] = useState(false);
  const [isPlayingRecitation, setIsPlayingRecitation] = useState(false);
  
  // Mushaf Specific State
  const [currentMushafAyah, setCurrentMushafAyah] = useState<number | null>(null);
  const [isMushafPlaying, setIsMushafPlaying] = useState(false);
  const [surahAyahs, setSurahAyahs] = useState<string[]>([]);
  const [surahAudioUrls, setSurahAudioUrls] = useState<string[]>([]); 

  const [ayahAudioUrl, setAyahAudioUrl] = useState<string | null>(null);
  const [result, setResult] = useState<RecitationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mushafAudioRef = useRef<HTMLAudioElement | null>(null);

  // Fetch Surah Text and All Audio URLs
  useEffect(() => {
    const fetchSurahData = async () => {
      setIsFetchingSurah(true);
      setError(null);
      try {
        const response = await fetch(`https://api.alquran.cloud/v1/surah/${selectedSurah.number}/${selectedReciter.identifier}`);
        const data = await response.json();
        
        if (data.code === 200) {
          const texts = data.data.ayahs.map((a: any) => a.text);
          const audios = data.data.ayahs.map((a: any) => a.audio.replace('http://', 'https://'));
          setSurahAyahs(texts);
          setSurahAudioUrls(audios);
          
          if (viewMode === 'mushaf') {
            stopMushafRecitation();
          }
        } else {
          throw new Error("Failed to load surah");
        }
      } catch (err) {
        setError("فشل تحميل بيانات السورة.");
      } finally {
        setIsFetchingSurah(false);
      }
    };
    fetchSurahData();
  }, [selectedSurah, selectedReciter]);

  // Synchronize Ayah Audio for Hafiz Mode
  useEffect(() => {
    if (viewMode !== 'hafiz' || surahAudioUrls.length === 0) return;
    const url = surahAudioUrls[selectedAyahIndex];
    setAyahAudioUrl(url);
    if (audioRef.current) {
        audioRef.current.load();
    }
  }, [selectedAyahIndex, surahAudioUrls, viewMode]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64Audio = (reader.result as string).split(',')[1];
          handleAnalyze(base64Audio);
        };
      };
      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setError("تعذر الوصول للميكروفون.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleAnalyze = async (audioBase64: string) => {
    setIsAnalyzing(true);
    setResult(null);
    try {
      const refText = surahAyahs[selectedAyahIndex] || "";
      const analysis = await analyzeRecitation(audioBase64, refText);
      setResult(analysis);
    } catch (err) {
      setError("حدث خطأ في التحليل.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleRecitation = () => {
    if (!audioRef.current || !ayahAudioUrl) return;
    if (isPlayingRecitation) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(e => {
        console.error("Playback failed:", e);
        setError("فشل تشغيل الصوت.");
      });
    }
  };

  const playMushafAyah = (index: number) => {
    if (!mushafAudioRef.current || surahAudioUrls.length === 0) return;
    setCurrentMushafAyah(index);
    setIsMushafPlaying(true);
    const audioUrl = surahAudioUrls[index];
    if (audioUrl) {
      mushafAudioRef.current.src = audioUrl;
      mushafAudioRef.current.play().catch(e => console.warn(e));
    }
  };

  const stopMushafRecitation = () => {
    if (mushafAudioRef.current) {
      mushafAudioRef.current.pause();
      mushafAudioRef.current.src = "";
    }
    setIsMushafPlaying(false);
    setCurrentMushafAyah(null);
  };

  const handleMushafAudioEnded = () => {
    if (currentMushafAyah !== null && currentMushafAyah < surahAudioUrls.length - 1) {
      playMushafAyah(currentMushafAyah + 1);
    } else {
      stopMushafRecitation();
    }
  };

  const reset = () => { setResult(null); setError(null); };

  const AyahMarker = ({ number }: { number: number }) => (
    <span className="relative inline-flex items-center justify-center w-10 h-10 mx-2 select-none align-middle transform translate-y-[-2px]">
      <svg className="absolute inset-0 w-full h-full text-[#C9A44C]" viewBox="0 0 100 100">
        <path d="M50 0 L61 39 L100 50 L61 61 L50 100 L39 61 L0 50 L39 39 Z" fill="none" stroke="currentColor" strokeWidth="8" />
        <circle cx="50" cy="50" r="35" fill="none" stroke="currentColor" strokeWidth="4" />
      </svg>
      <span className="relative z-10 font-sans font-black text-[10px] text-[#0F3D2E]">{number}</span>
    </span>
  );

  const OrnateCorner = ({ className }: { className: string }) => (
    <div className={`mushaf-corner ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <path d="M0 0 L100 0 L100 20 L40 20 C30 20 20 30 20 40 L20 100 L0 100 Z" fill="currentColor" opacity="0.8" />
        <circle cx="20" cy="20" r="10" fill="#0F3D2E" />
      </svg>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#2E2E2E]">
      <audio 
        ref={audioRef} 
        src={ayahAudioUrl || ''}
        onPlay={() => setIsPlayingRecitation(true)} 
        onPause={() => setIsPlayingRecitation(false)} 
        onEnded={() => setIsPlayingRecitation(false)} 
      />
      <audio ref={mushafAudioRef} onEnded={handleMushafAudioEnded} preload="auto" />

      {/* Navbar */}
      <header className="bg-[#0F3D2E] text-white p-5 shadow-lg border-b-4 border-[#C9A44C] sticky top-0 z-50">
        <div className="container mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-[#C9A44C] p-2 rounded-full shadow-md"><BookOpen size={24} className="text-[#0F3D2E]" /></div>
            <h1 className="text-xl font-bold font-serif hidden sm:block">حَافِظ الذكي</h1>
          </div>
          <div className="flex items-center gap-2 bg-white/10 p-1 rounded-2xl">
            <button onClick={() => { setViewMode('hafiz'); stopMushafRecitation(); }} className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${viewMode === 'hafiz' ? 'bg-[#C9A44C] text-[#0F3D2E]' : 'hover:bg-white/5'}`}>وضع التسميع</button>
            <button onClick={() => { setViewMode('mushaf'); reset(); }} className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${viewMode === 'mushaf' ? 'bg-[#C9A44C] text-[#0F3D2E]' : 'hover:bg-white/5'}`}>المصحف الشريف</button>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto p-4 md:p-8 grid md:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="md:col-span-4 space-y-6">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
            <h2 className="text-sm font-black mb-4 flex items-center gap-2 text-[#0F3D2E]"><BookIcon size={18} className="text-[#C9A44C]"/> اختر السورة</h2>
            <select className="w-full p-4 border-2 border-slate-100 rounded-2xl bg-slate-50 focus:border-[#C9A44C] outline-none font-bold text-sm" value={selectedSurah.number} onChange={(e) => { const s = ALL_SURAS.find(sur => sur.number === Number(e.target.value)); if(s) { setSelectedSurah(s); setSelectedAyahIndex(0); reset(); } }}>
              {ALL_SURAS.map(s => <option key={s.number} value={s.number}>{s.number}. {s.name}</option>)}
            </select>
          </div>
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
            <h2 className="text-sm font-black mb-4 flex items-center gap-2 text-[#0F3D2E]"><User size={18} className="text-[#C9A44C]"/> القارئ</h2>
            <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
              {RECITERS.map((reciter) => (
                <button key={reciter.identifier} onClick={() => { setSelectedReciter(reciter); stopMushafRecitation(); }} className={`w-full p-3 text-right rounded-2xl border flex items-center justify-between transition-all ${selectedReciter.identifier === reciter.identifier ? 'bg-[#C9A44C]/20 border-[#C9A44C] font-bold' : 'border-slate-50 hover:bg-slate-50'}`}>
                  <span className="text-sm">{reciter.name}</span>
                  {selectedReciter.identifier === reciter.identifier && <Volume2 size={16} className="text-[#0F3D2E]" />}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Content Area */}
        <div className="md:col-span-8">
          {viewMode === 'hafiz' ? (
            // Modern Hafiz Mode
            <div className="space-y-6">
              <div className="bg-white rounded-[2.5rem] p-10 shadow-lg border-t-8 border-[#0F3D2E] text-center min-h-[350px] flex flex-col justify-center relative">
                {error && <div className="absolute top-4 left-4 right-4 bg-red-50 text-red-600 p-3 rounded-xl text-xs font-bold border border-red-100 flex items-center gap-2"><AlertCircle size={14}/> {error}</div>}
                
                <div className="flex justify-between items-center mb-6 px-4">
                  <button onClick={() => setSelectedAyahIndex(prev => Math.max(0, prev - 1))} className="p-3 hover:bg-slate-50 rounded-full text-slate-400 transition-colors"><ChevronRight size={24}/></button>
                  <span className="text-[10px] font-black text-[#C9A44C] uppercase tracking-widest">الآية {selectedAyahIndex + 1}</span>
                  <button onClick={() => setSelectedAyahIndex(prev => Math.min(surahAyahs.length - 1, prev + 1))} className="p-3 hover:bg-slate-50 rounded-full text-slate-400 transition-colors"><ChevronLeft size={24}/></button>
                </div>

                <p className="quran-text text-4xl md:text-6xl leading-relaxed text-[#0F3D2E] mb-12">
                  {isFetchingSurah ? <Loader2 className="animate-spin mx-auto text-slate-200" size={48}/> : (surahAyahs[selectedAyahIndex] || "اختر آية للبدء")}
                </p>
                
                <div className="flex justify-center">
                  <button 
                    onClick={toggleRecitation} 
                    disabled={isFetchingSurah || !ayahAudioUrl}
                    className="flex items-center gap-3 px-8 py-4 bg-[#0F3D2E] text-white rounded-full shadow-xl hover:scale-105 transition-all disabled:opacity-50 disabled:scale-100"
                  >
                    {isPlayingRecitation ? <PauseCircle size={24}/> : <PlayCircle size={24}/>} 
                    استمع للنموذج
                  </button>
                </div>
              </div>

              {/* Recitation Interaction UI */}
              <div className="bg-white rounded-[2.5rem] p-10 shadow-sm border border-slate-100 flex flex-col items-center gap-8">
                {!result && !isAnalyzing ? (
                  <div className="flex flex-col items-center gap-4">
                    <button 
                      onClick={isRecording ? stopRecording : startRecording} 
                      className={`w-32 h-32 rounded-full flex items-center justify-center transition-all shadow-2xl ${isRecording ? 'bg-red-500 ring-8 ring-red-50 animate-pulse' : 'bg-[#0F3D2E] hover:scale-105 ring-8 ring-slate-50'}`}
                    >
                      {isRecording ? <Square fill="white" className="text-white" size={32}/> : <Mic className="text-white" size={48}/>}
                    </button>
                    <p className="text-sm font-bold text-slate-400">{isRecording ? "انقر للإيقاف والتحليل" : "انقر للتسميع والتحليل"}</p>
                  </div>
                ) : isAnalyzing ? (
                  <div className="text-center py-10">
                    <RefreshCcw className="animate-spin text-[#C9A44C] mx-auto mb-4" size={56}/>
                    <h3 className="text-xl font-bold">جاري تحليل التلاوة...</h3>
                    <p className="text-slate-400 text-sm mt-2">يقوم الذكاء الاصطناعي بمقارنة صوتك بالنص</p>
                  </div>
                ) : result && (
                  <div className="w-full space-y-6">
                     <div className="flex justify-between items-center p-6 bg-slate-50 rounded-3xl">
                        <div className="text-4xl font-black text-[#0F3D2E]">{result.accuracy}% <span className="text-sm text-slate-400 font-normal">دقة الحفظ</span></div>
                        <button onClick={reset} className="p-3 bg-white rounded-full shadow-sm hover:bg-slate-50 transition-colors"><RefreshCcw size={20}/></button>
                     </div>
                     <div className="p-8 bg-[#FAF9F6] rounded-[2rem] text-center space-x-reverse" dir="rtl">
                       {result.analysis.map((word, i) => (
                         <span key={i} className={`text-3xl font-serif mx-1 px-2 py-1 rounded-lg ${word.status === WordStatus.CORRECT ? 'text-green-800' : 'text-red-600 bg-red-50'}`}>{word.text}</span>
                       ))}
                     </div>
                     <p className="p-6 bg-[#0F3D2E] text-white rounded-3xl text-center italic">" {result.feedback} "</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            // Traditional Mushaf Page View
            <div className="mushaf-page-container rounded-[2rem] overflow-hidden flex flex-col h-[85vh] border-8 border-white shadow-2xl relative">
              {/* Ornate Frame Overlays */}
              <div className="mushaf-frame-outer"></div>
              <div className="mushaf-frame"></div>
              <OrnateCorner className="corner-tl" />
              <OrnateCorner className="corner-tr" />
              <OrnateCorner className="corner-bl" />
              <OrnateCorner className="corner-br" />

              {/* Mushaf Header Dashboard */}
              <div className="bg-[#fcf9f2] p-6 border-b border-[#C9A44C]/20 flex items-center justify-between z-20 relative px-16">
                 <button onClick={isMushafPlaying ? stopMushafRecitation : () => playMushafAyah(0)} className={`p-4 rounded-full shadow-xl transition-all ${isMushafPlaying ? 'bg-red-500' : 'bg-[#0F3D2E]'} text-white`}>
                   {isMushafPlaying ? <Pause size={24}/> : <PlayCircle size={24}/>}
                 </button>
                 <div className="text-center">
                    <p className="text-[10px] font-black text-[#C9A44C] uppercase tracking-widest mb-1">الجزء الأول</p>
                    <div className="h-0.5 w-12 bg-[#C9A44C] mx-auto opacity-30"></div>
                 </div>
                 <div className="flex gap-2">
                    <button onClick={() => { const idx = ALL_SURAS.findIndex(s => s.number === selectedSurah.number); if(idx > 0) setSelectedSurah(ALL_SURAS[idx-1]); }} className="p-2 hover:bg-[#C9A44C]/10 rounded-xl transition-all text-[#0F3D2E]"><SkipForward size={24}/></button>
                    <button onClick={() => { const idx = ALL_SURAS.findIndex(s => s.number === selectedSurah.number); if(idx < ALL_SURAS.length-1) setSelectedSurah(ALL_SURAS[idx+1]); }} className="p-2 hover:bg-[#C9A44C]/10 rounded-xl transition-all text-[#0F3D2E]"><SkipBack size={24}/></button>
                 </div>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-16 md:p-24 custom-scrollbar relative bg-[url('https://www.transparenttextures.com/patterns/parchment.png')]">
                <div className="max-w-2xl mx-auto text-center relative z-10">
                   {/* Surah Title Ornate Box */}
                   <div className="mb-16 relative py-6 px-12 border-[3px] border-double border-[#C9A44C] bg-white inline-block rounded-xl shadow-sm">
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-white px-4 text-[#C9A44C] text-[10px] font-bold">سُورَةُ</div>
                      <h2 className="quran-text text-5xl md:text-7xl text-[#0F3D2E] leading-none">{selectedSurah.name}</h2>
                      <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-white px-4 text-[#C9A44C] text-[8px] font-black uppercase">{selectedSurah.numberOfAyahs} آيات</div>
                   </div>

                   {/* Basmala */}
                   {selectedSurah.number !== 1 && selectedSurah.number !== 9 && (
                     <div className="quran-text text-5xl text-[#0F3D2E] mb-20 opacity-90 select-none tracking-tight">
                       بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
                     </div>
                   )}

                   {/* Page Text with Increased Justification and spacing */}
                   <div className="quran-text text-4xl md:text-5xl leading-[4.5] text-[#0F3D2E] text-justify space-x-reverse" dir="rtl">
                     {surahAyahs.map((text, idx) => (
                       <span 
                        key={idx} 
                        onClick={() => playMushafAyah(idx)} 
                        className={`inline transition-all cursor-pointer rounded-2xl px-2 py-4 mx-0.5 relative group ${currentMushafAyah === idx ? 'bg-[#C9A44C]/20 shadow-[0_0_40px_rgba(201,164,76,0.1)] ring-2 ring-[#C9A44C]/10' : 'hover:bg-[#C9A44C]/5'}`}
                       >
                         {text}
                         <AyahMarker number={idx + 1} />
                         
                         <div className="absolute -top-12 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#0F3D2E] text-white text-[9px] px-3 py-1.5 rounded-full pointer-events-none font-black whitespace-nowrap z-50 shadow-xl">
                           تلاوة الآية
                         </div>
                       </span>
                     ))}
                   </div>
                   
                   {/* Bottom Page Numbering Decoration */}
                   <div className="mt-20 flex justify-center">
                      <div className="relative w-12 h-12 flex items-center justify-center border-2 border-[#C9A44C] rounded-lg bg-white rotate-45">
                        <span className="text-xs font-black text-[#0F3D2E] -rotate-45">{selectedSurah.number}</span>
                      </div>
                   </div>
                </div>
              </div>

              {/* Custom Bottom Progress Bar */}
              {isMushafPlaying && (
                <div className="absolute bottom-0 left-0 w-full h-1 bg-slate-200 z-50">
                  <div className="h-full bg-gradient-to-r from-[#C9A44C] to-[#0F3D2E] transition-all duration-700" style={{ width: `${((currentMushafAyah || 0) + 1) / surahAyahs.length * 100}%` }}></div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="p-8 text-center bg-white border-t border-slate-50 text-[10px] text-slate-400 font-bold tracking-widest uppercase">
        صدقة جارية • حافظ الذكي لخدمة كتاب الله
      </footer>
    </div>
  );
};

export default App;
