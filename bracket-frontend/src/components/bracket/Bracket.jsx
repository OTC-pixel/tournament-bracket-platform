import { useEffect, useRef, memo } from 'react';
import { generateBracketHTML } from './BracketRenderer';

// memo prevents re-render unless bracket or tournament actually changed
const Bracket = memo(function Bracket({ bracket, tournament, iframeRef }) {
  const internalRef = useRef(null);
  const ref = iframeRef || internalRef;
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!bracket || Object.keys(bracket).length === 0) return;

    const iframe = ref.current;
    if (!iframe) return;

    // Only do a full write on first load
    // Subsequent updates come via postMessage (no re-render needed)
    if (!initializedRef.current) {
      const html = generateBracketHTML(bracket, tournament);
      if (!html) return;

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;

      doc.open();
      doc.write(html);
      doc.close();
      initializedRef.current = true;

      // Auto resize iframe to content height
      function resize() {
        try {
          const h = doc.documentElement.scrollHeight || doc.body.scrollHeight;
          if (h > 100) iframe.style.height = (h + 24) + 'px';
        } catch {}
      }

      iframe.onload = () => {
        resize();
        setTimeout(resize, 300);
        setTimeout(resize, 800);
        
        // Redraw lines after iframe loads
        try {
          const win = iframe.contentWindow;
          if (win && typeof win.drawLines === 'function') {
            setTimeout(() => win.drawLines(), 100);
            setTimeout(() => win.drawLines(), 300);
            setTimeout(() => win.drawLines(), 600);
          }
        } catch {}
      };
      
      // Also redraw after images load
      setTimeout(() => {
        try {
          const win = iframe.contentWindow;
          if (win && typeof win.drawLines === 'function') {
            win.drawLines();
          }
        } catch {}
      }, 500);
      
      setTimeout(resize, 300);
      setTimeout(resize, 800);
    }

    // Set up postMessage listener for bracket updates
    const handleMessage = (event) => {
      if (event.data?.type === 'UPDATE_BRACKET') {
        try {
          const win = iframe.contentWindow;
          if (win && win.postMessage) {
            win.postMessage({
              type: 'UPDATE_DATA',
              bracket: bracket,
              tournament: tournament
            }, '*');
          }
        } catch {}
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [bracket, tournament]);

  // Handle zoom/scroll events to redraw connectors
  useEffect(() => {
    const iframe = ref.current;
    if (!iframe) return;

    // Function to redraw lines inside iframe
    const redrawLines = () => {
      try {
        const win = iframe.contentWindow;
        if (win && typeof win.drawLines === 'function') {
          win.drawLines();
        }
      } catch {}
    };

    // Redraw on visibility change (tab switching)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setTimeout(redrawLines, 200);
      }
    };

    // Redraw on resize (this catches zoom changes)
    const handleResize = () => {
      // Debounced redraw
      clearTimeout(window._resizeTimer);
      window._resizeTimer = setTimeout(redrawLines, 150);
    };

    // Redraw on scroll
    const handleScroll = () => {
      // Only redraw if scrolling within the iframe container
      clearTimeout(window._scrollTimer);
      window._scrollTimer = setTimeout(redrawLines, 200);
    };

    // Add event listeners to the iframe window
    try {
      const win = iframe.contentWindow;
      if (win) {
        win.addEventListener('resize', handleResize);
        win.addEventListener('scroll', handleScroll);
        
        // Also listen for zoom changes via orientation change
        win.addEventListener('orientationchange', () => {
          setTimeout(redrawLines, 300);
        });
      }
    } catch {}

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleResize);

    // Redraw every few seconds in case of dynamic content
    const intervalId = setInterval(redrawLines, 5000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
      clearInterval(intervalId);
      clearTimeout(window._resizeTimer);
      clearTimeout(window._scrollTimer);
      
      try {
        const win = iframe.contentWindow;
        if (win) {
          win.removeEventListener('resize', handleResize);
          win.removeEventListener('scroll', handleScroll);
        }
      } catch {}
    };
  }, [ref]);

  // Additional effect to redraw lines when bracket data changes
  useEffect(() => {
    if (!initializedRef.current) return;
    
    const iframe = ref.current;
    if (!iframe) return;
    
    // Redraw lines after bracket data updates
    const redraw = () => {
      try {
        const win = iframe.contentWindow;
        if (win && typeof win.drawLines === 'function') {
          setTimeout(() => win.drawLines(), 100);
          setTimeout(() => win.drawLines(), 300);
        }
      } catch {}
    };
    
    // Redraw with delays to ensure DOM is ready
    setTimeout(redraw, 200);
    setTimeout(redraw, 500);
  }, [bracket, ref]);

  if (!bracket || Object.keys(bracket).length === 0) {
    return (
      <div className="text-center py-20 text-slate-500">
        <div className="text-5xl mb-4">🏆</div>
        <p>Bracket not yet generated for this tournament</p>
      </div>
    );
  }

  return (
    <iframe
      ref={ref}
      title="Tournament Bracket"
      className="w-full border-0 block"
      style={{ minHeight: '700px' }}
      sandbox="allow-scripts allow-same-origin"
    />
  );
}, (prevProps, nextProps) => {
  // Only re-render if tournament changes (not bracket — handled via postMessage)
  return (
    prevProps.tournament?.id === nextProps.tournament?.id &&
    prevProps.tournament?.trophy_url === nextProps.tournament?.trophy_url &&
    prevProps.tournament?.final_city === nextProps.tournament?.final_city
  );
});

export default Bracket;