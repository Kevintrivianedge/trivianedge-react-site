
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X, Send, Terminal, Loader2, User, Bot, Sparkles, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { API_ENDPOINTS } from '../constants/api';
import { getCsrfToken, addCsrfTokenToFormData, extractRotatedCsrfToken } from '../utils/csrf';
import { metaLeadFields, trackMetaLead } from '../utils/metaPixel';
import { storeFailedSubmission } from '../utils/serviceWorkerRegistry';
import { useTurnstile } from '../hooks/useTurnstile';

interface Message {
  role: 'user' | 'model';
  text: string;
  isInitial?: boolean;
}

const CHAT_TITLE_ID = 'chat-sidebar-title';

// ---------------------------------------------------------------------------
// Pure text-rendering helpers — defined at module level so they are never
// recreated on component re-renders (important during streaming where
// setMessages fires many times per second).
// ---------------------------------------------------------------------------

interface AriaLead {
  name?: string;
  email?: string;
  company?: string;
  need?: string;
  timeline?: string;
  notes?: string;
}

// Matches the hidden <!--LEAD:{...}--> marker Aria appends to the end of a
// response once it has captured an email + intent (see the Worker chat instructions).
// It is stripped from the displayed text and used to silently notify a human
// via the same /api/inquiry pipeline the contact form uses.
const LEAD_MARKER_RE = /<!--LEAD:(\{[\s\S]*?\})-->\s*$/;

function extractLeadMarker(text: string): { lead: AriaLead | null; cleanText: string } {
  const match = text.match(LEAD_MARKER_RE);
  if (!match) return { lead: null, cleanText: text };
  try {
    const lead = JSON.parse(match[1]) as AriaLead;
    return { lead, cleanText: text.slice(0, match.index).trimEnd() };
  } catch {
    return { lead: null, cleanText: text };
  }
}

/** Parse **bold** markdown syntax into <strong> elements */
function parseBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, j) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={j} className="text-cyan-300 font-bold">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

/** Render a single chat message string with bullet points and bold support */
function renderMessageText(text: string): React.ReactNode[] {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      const content = line.replace(/^[-*]\s/, '');
      return (
        <div key={i} className="flex gap-2 ml-2 mb-1">
          <span className="text-cyan-400 mt-1.5 text-[10px]">●</span>
          <span className="flex-1">{parseBold(content)}</span>
        </div>
      );
    }
    if (!line.trim()) {
      return <div key={i} className="h-2" />;
    }
    return (
      <p key={i} className="mb-1 last:mb-0">
        {parseBold(line)}
      </p>
    );
  });
}

const AriaAvatar = ({ isTyping = false, size = 'md' }) => {
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [isInteracting, setIsInteracting] = useState(false);
    const avatarRef = useRef<HTMLDivElement>(null);
    const containerClass = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
    const coreClass = size === 'sm' ? 'inset-[4px]' : 'inset-[6px]';
    const eyeSize = size === 'sm' ? 'w-2 h-2' : size === 'lg' ? 'w-4 h-4' : 'w-3 h-3';
    const happyEyeClass = size === 'sm' ? 'w-1.5 h-1' : size === 'lg' ? 'w-3 h-1.5' : 'w-2 h-1';
    
    // Mouse tracking for the eye — only enabled for the lg avatar (sidebar header).
    // Small avatars (message bubbles) don't need tracking and would otherwise
    // register an additional global mousemove handler per message.
    useEffect(() => {
        if (isTyping || size !== 'lg') return; // Only track on the large sidebar avatar
        
        const handleMouseMove = (e: MouseEvent) => {
            if (!avatarRef.current) return;
            const rect = avatarRef.current.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            
            const deltaX = e.clientX - centerX;
            const deltaY = e.clientY - centerY;
            
            // Normalize movement
            const distance = Math.min(Math.sqrt(deltaX * deltaX + deltaY * deltaY), 300);
            const angle = Math.atan2(deltaY, deltaX);
            
            const maxEyeMove = 6;
            const moveX = Math.cos(angle) * (distance / 300) * maxEyeMove;
            const moveY = Math.sin(angle) * (distance / 300) * maxEyeMove;
            
            setMousePos({ x: moveX, y: moveY });
        };

        window.addEventListener('mousemove', handleMouseMove, { passive: true });
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, [isTyping, size]);

    const handleBoop = () => {
        if (isTyping || isInteracting) return;
        setIsInteracting(true);
        setTimeout(() => setIsInteracting(false), 1500);
    };

    // Generate random particles for thinking state — stabilised with useMemo so positions
    // don't reset on every re-render (which restarts the Framer Motion animation).
    const particles = useMemo(
        () =>
            Array.from({ length: 5 }).map((_, i) => ({
                id: i,
                delay: i * 0.2,
                duration: 1 + Math.random(),
                x: (Math.random() - 0.5) * 40,
                y: (Math.random() - 0.5) * 40 - 20,
            })),
        [], // computed once per AriaAvatar mount
    );

    return (
        <motion.div 
            ref={avatarRef}
            onClick={handleBoop}
            className={`relative flex items-center justify-center flex-shrink-0 ${containerClass} ${!isTyping ? 'cursor-pointer' : ''}`}
            animate={{ 
                y: isTyping ? [0, -2, 0] : [0, -4, 0],
                rotateZ: isTyping ? 0 : mousePos.x * 2, // Slight head tilt based on mouse X
                scale: isInteracting ? [1, 1.2, 1] : 1 // Boop scale bounce
            }}
            transition={{ 
                duration: isInteracting ? 0.4 : (isTyping ? 1 : 4), 
                repeat: isInteracting ? 0 : Infinity, 
                ease: "easeInOut" 
            }}
            style={{ perspective: 1000 }}
        >
            {/* Outer aura - breathes */}
            <motion.div 
                animate={{ 
                    scale: isInteracting ? [1, 1.8, 1] : (isTyping ? [1, 1.4, 1] : [1, 1.1, 1]), 
                    opacity: isInteracting ? [0.6, 0.9, 0.6] : (isTyping ? [0.4, 0.8, 0.4] : [0.2, 0.4, 0.2]) 
                }}
                transition={{ duration: isInteracting ? 0.5 : (isTyping ? 1 : 3), repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-[-4px] rounded-full bg-cyan-500/40 blur-md"
            />
            
            {/* 3D Gyroscope Rings - Now with Parallax */}
            <motion.div 
                animate={{ 
                    rotateX: 360 + (mousePos.y * 5), 
                    rotateY: 180 + (mousePos.x * 5), 
                    rotateZ: 360 
                }}
                transition={{ duration: isTyping ? 2 : (isInteracting ? 1 : 10), repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full border border-cyan-400/50 border-t-cyan-300 shadow-[0_0_10px_rgba(64, 201, 200,0.5)]"
                style={{ transformStyle: 'preserve-3d' }}
            />
            <motion.div 
                animate={{ 
                    rotateX: -180 + (mousePos.y * 5), 
                    rotateY: 360 + (mousePos.x * 5), 
                    rotateZ: -360 
                }}
                transition={{ duration: isTyping ? 3 : (isInteracting ? 1.5 : 15), repeat: Infinity, ease: "linear" }}
                className="absolute inset-[2px] rounded-full border border-violet-500/50 border-b-violet-400 shadow-[0_0_10px_rgba(139,92,246,0.5)]"
                style={{ transformStyle: 'preserve-3d' }}
            />

            {/* Thinking Particles */}
            {isTyping && size === 'lg' && particles.map((p) => (
                <motion.div
                    key={p.id}
                    initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                    animate={{ 
                        opacity: [0, 1, 0], 
                        scale: [0, 1, 0],
                        x: p.x,
                        y: p.y
                    }}
                    transition={{ duration: p.duration, repeat: Infinity, delay: p.delay, ease: "easeOut" }}
                    className="absolute w-1.5 h-1.5 bg-cyan-300 rounded-full shadow-[0_0_5px_#40C9C8]"
                />
            ))}

            {/* The Core - Morphs shape when thinking */}
            <motion.div 
                animate={{ 
                    borderRadius: isTyping ? ["50%", "30%", "50%"] : ["50%", "50%", "50%"],
                    scale: isInteracting ? [0.9, 1.2, 0.9] : (isTyping ? [0.9, 1.1, 0.9] : [0.95, 1.05, 0.95]),
                    rotate: isInteracting ? 360 : (isTyping ? 90 : 0)
                }}
                transition={{ duration: isInteracting ? 0.8 : (isTyping ? 1.5 : 4), repeat: Infinity, ease: "easeInOut" }}
                className={`absolute ${coreClass} bg-gradient-to-br from-cyan-400 via-violet-500 to-fuchsia-600 shadow-[0_0_15px_rgba(64, 201, 200,0.8)] flex items-center justify-center overflow-hidden`}
            >
                <div className="absolute inset-0 bg-white/20 mix-blend-overlay" />
                
                {/* The "Face/Eye" - Expressive */}
                <div className="relative w-full h-full flex items-center justify-center gap-[2px]">
                    {isInteracting ? (
                        // Happy/Booped: Squinting eyes ^ ^
                        <motion.div 
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="flex gap-1"
                        >
                            <div className={`${happyEyeClass} bg-white shadow-[0_0_5px_white]`} style={{ borderRadius: '50% 50% 0 0' }} />
                            <div className={`${happyEyeClass} bg-white shadow-[0_0_5px_white]`} style={{ borderRadius: '50% 50% 0 0' }} />
                        </motion.div>
                    ) : isTyping ? (
                        // Thinking/Processing: Waveform
                        <>
                            <motion.div animate={{ height: ['20%', '80%', '20%'] }} transition={{ duration: 0.4, repeat: Infinity, delay: 0 }} className="w-1 bg-white rounded-full shadow-[0_0_5px_white]" />
                            <motion.div animate={{ height: ['20%', '100%', '20%'] }} transition={{ duration: 0.4, repeat: Infinity, delay: 0.1 }} className="w-1 bg-white rounded-full shadow-[0_0_5px_white]" />
                            <motion.div animate={{ height: ['20%', '80%', '20%'] }} transition={{ duration: 0.4, repeat: Infinity, delay: 0.2 }} className="w-1 bg-white rounded-full shadow-[0_0_5px_white]" />
                        </>
                    ) : (
                        // Idle: Friendly Blinking Eye that tracks mouse
                        <motion.div 
                            animate={{ 
                                scaleY: [1, 1, 0.1, 1, 1], // Blink
                                scaleX: [1, 1, 1.2, 1, 1],
                                x: mousePos.x,
                                y: mousePos.y
                            }}
                            transition={{ 
                                duration: 4, 
                                repeat: Infinity, 
                                times: [0, 0.45, 0.5, 0.55, 1],
                                // Override transition for x/y to be smooth and immediate
                                x: { type: "spring", stiffness: 100, damping: 10, mass: 0.5 },
                                y: { type: "spring", stiffness: 100, damping: 10, mass: 0.5 }
                            }}
                            className={`${eyeSize} bg-white rounded-full shadow-[0_0_8px_white]`}
                        />
                    )}
                </div>
            </motion.div>
        </motion.div>
    );
};

export const ChatSidebar: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: "Hi! I'm Aria, your AI guide from TrivianEdge.\n\nHow may I help you today?", isInitial: true }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const leadSentRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  // Bot checks load the first time the chat is opened, not on every page view.
  // Chat messages and the lead hand-off each get their own single-use token.
  const [hasOpened, setHasOpened] = useState(false);
  useEffect(() => { if (isOpen) setHasOpened(true); }, [isOpen]);
  const chatCheck = useTurnstile('chat', hasOpened);
  const leadCheck = useTurnstile('chat_lead', hasOpened);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) scrollToBottom();
  }, [isOpen, messages, isTyping]);

  // Real DOM `inert` (not just aria-hidden) so the panel's buttons/input are
  // neither focusable nor tab-reachable while translated off-screen — axe's
  // aria-hidden-focus rule correctly flags aria-hidden alone as invalid when
  // the element still contains focusable descendants.
  useEffect(() => {
    const node = sidebarRef.current as (HTMLDivElement & { inert: boolean }) | null;
    if (node) node.inert = !isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 50);
    const previousLocks = Number(document.body.dataset.scrollLocks ?? '0');
    document.body.dataset.scrollLocks = String(previousLocks + 1);
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(focusTimer);
      const locks = Math.max(0, Number(document.body.dataset.scrollLocks ?? '1') - 1);
      document.body.dataset.scrollLocks = String(locks);
      if (locks === 0) document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Close on Escape, trap Tab focus inside the panel while open.
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') { onClose(); return; }
        if (e.key === 'Tab' && sidebarRef.current) {
            const focusable = Array.from(
                sidebarRef.current.querySelectorAll<HTMLElement>(
                    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
                )
            ).filter(el => !el.hasAttribute('disabled') && el.tabIndex >= 0);
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first) { e.preventDefault(); last.focus(); }
            } else {
                if (document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSend = async () => {
    if (!input.trim() || isTyping) return;
    
    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsTyping(true);

    // Build history from conversation messages, excluding the initial welcome message
    const history = messages.filter(m => !m.isInitial).slice(-20).map(m => ({
        role: m.role === 'model' ? 'assistant' as const : 'user' as const,
        content: m.text.slice(0, 4000),
    }));

    try {
        const turnstileToken = await chatCheck.getToken();
        const response = await fetch(API_ENDPOINTS.CHAT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: userMsg,
                history,
                csrf_token: getCsrfToken(),
                turnstile_token: turnstileToken,
            }),
        });
        // The token was spent on this request; start fetching the next one.
        chatCheck.reset();

        extractRotatedCsrfToken(response);
        if (!response.ok || !response.body) {
            const apiError = new Error(`API error: ${response.status}`) as Error & { status?: number; code?: string };
            apiError.status = response.status;
            try {
                const errBody = await response.clone().json() as { code?: string };
                apiError.code = errBody.code;
            } catch { /* streaming or empty body */ }
            throw apiError;
        }

        let fullResponse = '';
        // Add placeholder for model response
        setMessages(prev => [...prev, { role: 'model', text: '' }]);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                const data = line.slice(6).trim();
                if (!data || data === '[DONE]') continue;
                try {
                    const parsed = JSON.parse(data);
                    const text: string =
                        parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta'
                            ? parsed.delta.text ?? ''
                            : '';
                    if (text) {
                        fullResponse += text;
                        // Strip the (possibly still-streaming, unterminated) lead marker so
                        // its raw JSON never flashes on screen before extractLeadMarker runs
                        // on the completed response below.
                        const displayText = fullResponse.replace(/<!--LEAD:[\s\S]*$/, '');
                        setMessages(prev =>
                            prev.map((msg, i) =>
                                i === prev.length - 1 && msg.role === 'model'
                                    ? { ...msg, text: displayText }
                                    : msg,
                            ),
                        );
                    }
                } catch (_e) {
                    // Skip unparseable SSE lines (e.g., empty data, incomplete JSON)
                }
            }
        }

        if (!fullResponse) {
            setMessages(prev =>
                prev.map((msg, i) =>
                    i === prev.length - 1 && msg.role === 'model' && !msg.text
                        ? { ...msg, text: 'Connection interrupted. Please try again.' }
                        : msg,
                ),
            );
        } else {
            const { lead, cleanText } = extractLeadMarker(fullResponse);
            if (cleanText !== fullResponse) {
                setMessages(prev =>
                    prev.map((msg, i) =>
                        i === prev.length - 1 && msg.role === 'model'
                            ? { ...msg, text: cleanText }
                            : msg,
                    ),
                );
            }
            if (lead?.email && !leadSentRef.current) {
                leadSentRef.current = true;
                const metaFields = metaLeadFields();
                // Runs in the background so the chat never waits on the lead hand-off.
                void leadCheck.getToken().then((leadToken) => {
                    const leadData = {
                        name: lead.name || 'Aria chat visitor',
                        company: lead.company || 'Not provided',
                        email: lead.email,
                        need: lead.need || 'Aria chat inquiry',
                        timeline: lead.timeline || 'Not specified',
                        message: lead.notes || 'Captured via the Aria chat assistant.',
                        csrf_token: getCsrfToken(),
                        turnstile_token: leadToken,
                        ...metaFields,
                    };
                    return fetch(API_ENDPOINTS.INQUIRY, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(leadData),
                    }).then((res) => {
                        if (res.ok) trackMetaLead(metaFields);
                    }).catch(async (err) => {
                        console.error('[Aria] lead capture failed', err);
                        try {
                            await storeFailedSubmission(API_ENDPOINTS.INQUIRY, leadData);
                        } catch (storageErr) {
                            console.error('[Aria] failed to store lead', storageErr);
                        }
                    }).finally(() => leadCheck.reset());
                });
            }
        }
    } catch (error) {
        console.error("Chat error", error);
        // A 400/401/403 from our own worker means the Anthropic API key is missing or
        // invalid server-side (a config problem), not a transient network failure —
        // surface that distinctly so it's diagnosable from the UI instead of reading
        // as a generic "try again" that will never actually succeed.
        const { status, code } = (error as { status?: number; code?: string }) ?? {};
        const text = code === 'bot_check_failed'
            ? "Please complete the quick security check below the message box, then send your message again."
            : status === 400 || status === 401 || status === 403
            ? "Aria is temporarily unavailable while we finish setting her up. Please use the contact form below, or email kevin.v@trivianedge.com directly."
            : "Connection interrupted. Please try again.";
        setMessages(prev => [...prev, { role: 'model', text }]);
    } finally {
        setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    setMessages([{ role: 'model', text: "Hi! I'm Aria, your AI guide from TrivianEdge.\n\nHow may I help you today?", isInitial: true }]);
    systemContextRef.current = '';
    leadSentRef.current = false;
  };

  return (
    <>
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[190] transition-opacity duration-500 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />

      {/* Sidebar — full-width on mobile, 600px on larger screens */}
      <div
        ref={sidebarRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={CHAT_TITLE_ID}
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 right-0 w-full sm:w-[600px] bg-[#050508] border-l border-white/10 z-[200] transform transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] shadow-2xl flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 blur-[80px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-violet-500/10 blur-[80px] pointer-events-none" />

        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-white/10 flex justify-between items-center bg-gradient-to-r from-cyan-900/10 to-transparent relative z-10">
            <div className="flex items-center gap-4">
                {/* Animated Aria Avatar */}
                <AriaAvatar isTyping={isTyping} size="lg" />
                <div>
                    <h3 id={CHAT_TITLE_ID} className="font-bold text-white text-xl tracking-tight font-['Space_Grotesk']">Aria</h3>
                    <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_10px_#60B46D]" />
                        <span className="text-[10px] uppercase tracking-widest text-emerald-500/80 font-mono">
                            {isTyping ? "Analyzing..." : "Online"}
                        </span>
                    </div>
                </div>
            </div>
            <div className="flex items-center gap-1">
                <button 
                    onClick={handleClearChat}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors text-gray-400 hover:text-cyan-400 min-w-[44px] min-h-[44px] flex items-center justify-center"
                    title="Reset Conversation"
                    aria-label="Reset conversation"
                >
                    <RefreshCw className="w-4 h-4" />
                </button>
                <button 
                    onClick={onClose}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors text-gray-400 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
                    aria-label="Close AI Assistant"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>
        </div>

        {/* Messages Area */}
        <div
          className="flex-1 overflow-y-auto overscroll-none p-4 sm:p-6 space-y-6 scrollbar-thin scrollbar-thumb-cyan-900/20 scrollbar-track-transparent relative z-10"
          aria-live="polite"
          aria-atomic="false"
          aria-relevant="additions"
        >
            {/* Existing messages — rendered outside AnimatePresence so Framer
                Motion's reconciler is not re-evaluated on every streaming chunk. */}
            {messages.map((msg, idx) => (
                <motion.div 
                    key={idx} 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                    <div className={`flex items-center justify-center flex-shrink-0 mt-1 ${msg.role === 'user' ? 'w-8 h-8 rounded-full bg-violet-500/20 text-violet-400 border border-violet-500/30 shadow-lg' : ''}`}>
                        {msg.role === 'user' ? <User className="w-4 h-4" /> : <AriaAvatar size="sm" />}
                    </div>
                    <div className={`p-4 rounded-2xl max-w-[85%] text-sm leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-violet-500/10 border border-violet-500/20 text-violet-100 rounded-tr-none' : 'bg-white/5 border border-white/10 text-gray-300 rounded-tl-none'}`}>
                        {renderMessageText(msg.text)}
                    </div>
                </motion.div>
            ))}
            {/* Only the typing indicator needs AnimatePresence for exit animation */}
            <AnimatePresence>
                {isTyping && (
                    <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="flex gap-4"
                    >
                        <div className="flex items-center justify-center flex-shrink-0 mt-1">
                            <AriaAvatar isTyping={true} size="sm" />
                        </div>
                        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 rounded-tl-none flex items-center gap-2">
                            <motion.div animate={{ y: [0, -5, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0 }} className="w-2 h-2 rounded-full bg-cyan-400/60" />
                            <motion.div animate={{ y: [0, -5, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }} className="w-2 h-2 rounded-full bg-cyan-400/60" />
                            <motion.div animate={{ y: [0, -5, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }} className="w-2 h-2 rounded-full bg-cyan-400/60" />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 sm:p-6 border-t border-white/10 bg-black/20 backdrop-blur-md relative z-10">
            <div className="relative group">
                <input 
                    ref={inputRef}
                    maxLength={4000}
                    type="text" 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Inquire about our capabilities..."
                    style={{ fontSize: '16px' }} // Prevent iOS zoom on focus
                    className="w-full bg-black/40 border border-white/10 rounded-xl py-4 pl-4 pr-12 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500/50 focus:bg-black/60 transition-all font-mono"
                />
                <button 
                    onClick={handleSend}
                    disabled={!input.trim() || isTyping}
                    className="absolute right-2 top-2 p-2 rounded-lg bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500 hover:text-black transition-all disabled:opacity-30 disabled:hover:bg-cyan-500/10 disabled:hover:text-cyan-400 min-w-[44px] min-h-[44px] flex items-center justify-center"
                    aria-label="Send message"
                >
                    {isTyping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
            </div>
            {chatCheck.enabled && <div ref={chatCheck.containerRef} className="mt-3 flex justify-center empty:hidden" />}
            {leadCheck.enabled && <div ref={leadCheck.containerRef} className="mt-3 flex justify-center empty:hidden" />}
            <div className="mt-4 flex items-center justify-center gap-2 opacity-50">
                <Sparkles className="w-3 h-3 text-cyan-500" />
                <span className="text-[10px] text-gray-500 uppercase tracking-widest font-mono">Powered by Aria AI · TrivianEdge</span>
            </div>
        </div>
      </div>
    </>
  );
};

export default ChatSidebar;
